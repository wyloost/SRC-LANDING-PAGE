/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Layers,
  Palette,
  Package,
  Share2,
  Sparkles,
  Compass,
  Menu,
  X,
  Mail,
  Send,
  CheckCircle2,
  ChevronUp,
  AlertCircle,
  Award,
  Clock,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DESIGNER_PROFILE,
  PORTFOLIO_IMAGES,
  getLocalizedMarqueeItems,
  getLocalizedPricingPackages,
  getLocalizedProcessSteps,
  getLocalizedProfile,
  getLocalizedProjects,
  getLocalizedServices,
  getLocalizedStats,
  type ResponsiveImageAsset,
} from './portfolioData';
import {
  buildLocalizedPath,
  parseRoute,
  type Locale,
} from './i18n';
import { GlowAnchor, GlowButton, GlowCard } from './components/GlowCard';
import { ThemeToggle } from './components/ThemeToggle';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { SeoManager } from './components/SeoManager';
import { NotFoundPage } from './components/NotFoundPage';
import { HeroTypingLine } from './components/HeroTypingLine';

const NAV_ITEMS = [
  { id: 'hero', labelKey: 'nav.home' },
  { id: 'about', labelKey: 'nav.about' },
  { id: 'services', labelKey: 'nav.services' },
  { id: 'projects', labelKey: 'nav.projects' },
  { id: 'process', labelKey: 'nav.process' },
  { id: 'contact', labelKey: 'nav.contact' },
] as const;

/**
 * Reveal-on-scroll wrapper using IntersectionObserver.
 * Animates only transform and opacity, respecting prefers-reduced-motion.
 */
function Reveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px -16px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-item ${visible ? 'is-visible' : ''} ${className}`}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Responsive modern picture element (AVIF + WebP + fallback)
 */
function ResponsivePicture({
  asset,
  customSrc,
  alt,
  sizes,
  className = '',
  imgStyle,
  eager = false,
  onError,
}: {
  asset: ResponsiveImageAsset;
  customSrc?: string;
  alt: string;
  sizes: string;
  className?: string;
  imgStyle?: React.CSSProperties;
  eager?: boolean;
  onError?: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const isCustomOverride = customSrc && customSrc !== asset.fallback;

  const blurStyle: React.CSSProperties | undefined =
    asset.blurDataURL && !loaded
      ? {
          backgroundImage: `url("${asset.blurDataURL}")`,
          backgroundSize: 'cover',
          backgroundPosition: (imgStyle?.objectPosition as string) || '50% 50%',
        }
      : undefined;

  if (isCustomOverride) {
    return (
      <img
        src={customSrc}
        alt={alt}
        width={asset.width}
        height={asset.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        fetchPriority={eager ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={onError}
        className={`${className} transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-95'
        }`.trim()}
        style={{ ...blurStyle, ...imgStyle }}
      />
    );
  }

  return (
    <picture className="block w-full h-full relative" style={blurStyle}>
      <source type="image/avif" srcSet={asset.avifSrcSet} sizes={sizes} />
      <source type="image/webp" srcSet={asset.webpSrcSet} sizes={sizes} />
      <img
        src={asset.fallback}
        alt={alt}
        width={asset.width}
        height={asset.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        fetchPriority={eager ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={onError}
        className={`${className} transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-95'
        }`.trim()}
        style={imgStyle}
      />
    </picture>
  );
}

export default function App() {
  const { t, i18n } = useTranslation();

  const [route, setRoute] = useState(() =>
    typeof window !== 'undefined'
      ? parseRoute(window.location.pathname)
      : { locale: 'en' as Locale, basePath: '/', sectionId: null, isNotFound: false }
  );

  const locale = route.locale;
  const profile = getLocalizedProfile(locale);
  const marqueeItems = getLocalizedMarqueeItems(locale);
  const stats = getLocalizedStats(locale);
  const services = getLocalizedServices(locale);
  const projects = getLocalizedProjects(locale);
  const processSteps = getLocalizedProcessSteps(locale);
  const pricingPackages = getLocalizedPricingPackages(locale);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const selectedProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;
  const selectedService = selectedServiceId
    ? services.find((s) => s.id === selectedServiceId) ?? null
    : null;

  const [heroImgSrc, setHeroImgSrc] = useState<string>(
    DESIGNER_PROFILE.portrait || PORTFOLIO_IMAGES.portraitAsset.fallback
  );
  const [heroCutoutFailed, setHeroCutoutFailed] = useState(false);

  const heroFallbackIdxRef = useRef<number>(0);
  const heroParallaxRef = useRef<HTMLDivElement | null>(null);
  const heroParallaxRafRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const langFadeTimerRef = useRef<number | null>(null);
  const langFadeRafRef = useRef<number | null>(null);
  const [isLangFading, setIsLangFading] = useState(false);

  // Sync i18n strictly from URL route (never browser/cookie/location redirect)
  useEffect(() => {
    if (i18n.language !== route.locale) {
      void i18n.changeLanguage(route.locale);
    }
  }, [route.locale, i18n]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parseRoute(window.location.pathname);
      setRoute(parsed);
      setMobileMenuOpen(false);
      if (parsed.sectionId) {
        window.requestAnimationFrame(() => {
          document.getElementById(parsed.sectionId!)?.scrollIntoView({ behavior: 'smooth' });
        });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Scroll to matching section when landing directly on /about, /id/about, or #hash
  useEffect(() => {
    if (typeof window === 'undefined' || route.isNotFound) return;
    const hashTarget = window.location.hash.replace(/^#/, '');
    const targetId = route.sectionId || hashTarget;
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        setActiveSection(targetId);
        el.scrollIntoView({ behavior: 'auto' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [route.sectionId, route.isNotFound]);

  const handleSwitchLocale = (nextLocale: Locale) => {
    if (typeof window === 'undefined' || nextLocale === route.locale) return;
    const currentHash = window.location.hash;
    const currentSearch = window.location.search;
    const nextUrl = buildLocalizedPath(nextLocale, route.basePath, currentSearch, currentHash);
    window.history.pushState(null, '', nextUrl);
    void i18n.changeLanguage(nextLocale);
    setRoute(parseRoute(window.location.pathname));
    setMobileMenuOpen(false);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (langFadeTimerRef.current !== null) {
        window.clearTimeout(langFadeTimerRef.current);
      }
      if (langFadeRafRef.current !== null) {
        window.cancelAnimationFrame(langFadeRafRef.current);
      }
      setIsLangFading(false);
      langFadeRafRef.current = window.requestAnimationFrame(() => {
        setIsLangFading(true);
        langFadeTimerRef.current = window.setTimeout(() => {
          setIsLangFading(false);
          langFadeTimerRef.current = null;
        }, 220);
      });
    }
  };

  useEffect(() => {
    if (DESIGNER_PROFILE.portrait) {
      heroFallbackIdxRef.current = 0;
      setHeroImgSrc(DESIGNER_PROFILE.portrait);
    }
  }, [DESIGNER_PROFILE.portrait]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (heroParallaxRafRef.current !== null) {
        window.cancelAnimationFrame(heroParallaxRafRef.current);
      }
      if (langFadeTimerRef.current !== null) {
        window.clearTimeout(langFadeTimerRef.current);
      }
      if (langFadeRafRef.current !== null) {
        window.cancelAnimationFrame(langFadeRafRef.current);
      }
    };
  }, []);

  // Desktop-only subtle parallax for the Hero arch portrait (respects prefers-reduced-motion)
  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (typeof window === 'undefined' || e.pointerType === 'touch') return;
    if (window.innerWidth < 1024) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const target = heroParallaxRef.current;
    if (!target) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    if (heroParallaxRafRef.current !== null) {
      window.cancelAnimationFrame(heroParallaxRafRef.current);
    }

    heroParallaxRafRef.current = window.requestAnimationFrame(() => {
      target.style.transform = `translate3d(${(nx * 14).toFixed(2)}px, ${(ny * 10).toFixed(2)}px, 0)`;
    });
  };

  const handleHeroPointerLeave = () => {
    const target = heroParallaxRef.current;
    if (!target) return;
    if (heroParallaxRafRef.current !== null) {
      window.cancelAnimationFrame(heroParallaxRafRef.current);
    }
    target.style.transform = 'translate3d(0, 0, 0)';
  };

  // Track active section in navbar via IntersectionObserver
  useEffect(() => {
    if (typeof window === 'undefined' || route.isNotFound) return;
    const sectionIds = NAV_ITEMS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visibleEntries[0]?.target?.id) {
          setActiveSection(visibleEntries[0].target.id);
        }
      },
      { threshold: [0.2, 0.45], rootMargin: '-88px 0px -35% 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [route.isNotFound]);

  // Close open modals with Escape key & lock background scroll when open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedProjectId) setSelectedProjectId(null);
      else if (selectedServiceId) setSelectedServiceId(null);
      else if (mobileMenuOpen) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProjectId, selectedServiceId, mobileMenuOpen]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const hasModal = Boolean(selectedProjectId || selectedServiceId);
    const previousOverflow = document.body.style.overflow;
    if (hasModal) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedProjectId, selectedServiceId]);

  const handleHeroImgError = () => {
    const fallbacks = [
      PORTFOLIO_IMAGES.portraitAsset.fallback,
      '/images/profile-portrait-800.webp',
      '/assets/aistudio/file_000000000c089211b201e7b0f01138d4_fc19beff.png',
    ];
    while (heroFallbackIdxRef.current < fallbacks.length) {
      const candidate = fallbacks[heroFallbackIdxRef.current];
      heroFallbackIdxRef.current += 1;
      if (candidate && candidate !== heroImgSrc) {
        setHeroImgSrc(candidate);
        return;
      }
    }
  };

  // Inquiry form state (store stable IDs so language switch preserves selection cleanly)
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    serviceId: services[0]?.id || 'brand-identity',
    budgetId: pricingPackages[1]?.id || 'growth',
    message: '',
  });
  const [formErrors, setFormErrors] = useState<
    Record<string, 'nameRequired' | 'emailRequired' | 'emailInvalid' | 'messageRequired'>
  >({});
  const [formSubmitted, setFormSubmitted] = useState(false);

  const selectedServiceLabel =
    services.find((s) => s.id === formState.serviceId)?.title || services[0]?.title || '';
  const selectedBudgetLabel =
    pricingPackages.find((p) => p.id === formState.budgetId)?.budgetOption ||
    pricingPackages[1]?.budgetOption ||
    '';

  const categories = ['All', 'Branding', 'Logo Design', 'Packaging', 'Digital Art'] as const;

  const filteredProjects =
    activeCategory === 'All'
      ? projects
      : projects.filter((p) => p.category === activeCategory);

  const markCopied = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopiedEmail(true);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedEmail(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      markCopied();
      return;
    } catch {
      // Fallback for restricted iframe clipboard permissions
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = profile.email;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) markCopied();
    } catch {
      // Clipboard unavailable
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<
      string,
      'nameRequired' | 'emailRequired' | 'emailInvalid' | 'messageRequired'
    > = {};
    if (!formState.name.trim()) errors.name = 'nameRequired';
    if (!formState.email.trim()) {
      errors.email = 'emailRequired';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email)) {
      errors.email = 'emailInvalid';
    }
    if (!formState.message.trim()) {
      errors.message = 'messageRequired';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setFormSubmitted(true);
  };

  const constructWhatsAppUrl = () => {
    const text = encodeURIComponent(
      t('contact.whatsappPrefill', {
        designer: profile.name,
        client: formState.name || t('contact.whatsappFallbackClient'),
        service: selectedServiceLabel,
        budget: selectedBudgetLabel,
        details: formState.message || t('contact.whatsappFallbackDetails'),
      })
    );
    const cleanNumber = profile.whatsappNumber.replace(/[^0-9]/g, '');
    return `https://wa.me/${cleanNumber}?text=${text}`;
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    setActiveSection(id);

    if (route.isNotFound) {
      const nextUrl = buildLocalizedPath(
        locale,
        '/',
        '',
        id === 'hero' ? '' : `#${id}`
      );
      window.history.pushState(null, '', nextUrl);
      setRoute(parseRoute(window.location.pathname));
      window.setTimeout(() => {
        if (id === 'hero') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
      return;
    }

    if (typeof window !== 'undefined') {
      const targetUrl = buildLocalizedPath(
        locale,
        '/',
        window.location.search,
        id === 'hero' ? '' : `#${id}`
      );
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== targetUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
    }

    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const getServiceIcon = (id: string) => {
    const iconProps = {
      className: 'w-5 h-5',
      style: { color: 'var(--accent-text)' },
    };
    switch (id) {
      case 'brand-identity':
        return <Layers {...iconProps} />;
      case 'logo-visual-systems':
        return <Palette {...iconProps} />;
      case 'packaging-design':
        return <Package {...iconProps} />;
      case 'social-media-design':
        return <Share2 {...iconProps} />;
      case 'digital-illustration':
        return <Sparkles {...iconProps} />;
      case 'creative-direction':
      default:
        return <Compass {...iconProps} />;
    }
  };

  return (
    <div
      className="min-h-screen relative overflow-x-clip theme-surface"
      style={{
        backgroundColor: 'var(--bg-page)',
        color: 'var(--text-primary)',
      }}
    >
      <SeoManager
        locale={locale}
        basePath={route.basePath}
        isNotFound={route.isNotFound}
      />
      {/* Atmospheric Radial Depth derived strictly from theme palette */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-1/2 -translate-x-1/2 w-[1100px] max-w-full h-[520px] pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(ellipse at top, color-mix(in srgb, var(--color-accent) 14%, transparent) 0%, transparent 70%)',
        }}
      />

      {/* 1. NAVIGATION BAR */}
      <header
        className="sticky top-0 z-40 backdrop-blur-md theme-surface"
        style={{
          backgroundColor: 'var(--bg-header)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="site-container h-20 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Logo / Brand Wordmark */}
          <a
            href={buildLocalizedPath(locale, '/', '', '#hero')}
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('hero');
            }}
            className="interactive-hover interactive-press inline-flex items-center gap-1.5 sm:gap-2 type-wordmark shrink-0 h-11"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>{profile.wordmark.replace('.', '')}</span>
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: 'var(--accent-bg)',
                boxShadow: '0 0 12px var(--glow-shadow)',
              }}
            />
          </a>

          {/* Desktop Navigation Links with Sliding Underline & Active State */}
          <nav aria-label={t('nav.mainLabel')} className="hidden lg:flex items-center gap-2 xl:gap-4">
            {NAV_ITEMS.map((nav) => {
              const isActive = !route.isNotFound && activeSection === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nav-link h-11 whitespace-nowrap shrink-0 ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  {t(nav.labelKey)}
                </button>
              );
            })}
          </nav>

          {/* Action Area: Language Switcher, Theme Toggle, WhatsApp Button & Mobile Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSwitcher
              locale={locale}
              basePath={route.basePath}
              onSelectLocale={handleSwitchLocale}
            />

            <ThemeToggle />

            <GlowAnchor
              href={profile.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center gap-2 px-4 xl:px-5 h-11 rounded-xl type-button whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-on-bg)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <span aria-hidden="true" className="whatsapp-icon w-4 h-4 shrink-0" />
              <span>{t('nav.whatsapp')}</span>
            </GlowAnchor>

            {/* Mobile menu toggle (>= 44x44px touch target) */}
            <GlowButton
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </GlowButton>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden px-4 py-6 shadow-2xl theme-surface"
            style={{
              backgroundColor: 'var(--bg-section-alt)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <nav aria-label={t('nav.mainLabel')} className="site-container flex flex-col gap-2">
              {NAV_ITEMS.map((nav) => {
                const isActive = !route.isNotFound && activeSection === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => scrollToSection(nav.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`nav-link text-left justify-start px-3 min-h-[44px] rounded-lg ${
                      isActive ? 'is-active' : ''
                    }`}
                  >
                    {t(nav.labelKey)}
                  </button>
                );
              })}

              <div
                className="pt-4 mt-2 flex flex-col gap-3"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <GlowAnchor
                  href={profile.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl type-button"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-on-bg)',
                  }}
                >
                  <span aria-hidden="true" className="whatsapp-icon w-4 h-4 shrink-0" />
                  <span>{t('nav.chatWhatsApp')}</span>
                </GlowAnchor>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className={`relative z-10 ${isLangFading ? 'lang-fade-active' : ''}`}>
        {route.isNotFound ? (
          <NotFoundPage
            onGoHome={() => scrollToSection('hero')}
            onExploreProjects={() => scrollToSection('projects')}
          />
        ) : (
        <>
        {/* 2. HERO SECTION */}
        <section
          id="hero"
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
          className="relative flex items-center py-8 sm:py-10 lg:py-8 lg:min-h-[calc(100svh-80px)] overflow-x-clip theme-surface"
          style={{
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="site-container">
            <div className="grid grid-cols-1 lg:grid-cols-[55fr_45fr] gap-y-6 lg:gap-y-0 gap-x-10 xl:gap-x-14 items-center">
              {/* Group 1 (Mobile: 1st | Desktop: Left top): Role Label, 3-Line Headline & Typing Line */}
              <div className="order-1 lg:col-start-1 lg:row-start-1 lg:self-end flex flex-col justify-end min-w-0">
                <div
                  className="hero-fade-up inline-flex items-center gap-2.5 px-4 py-2 rounded-full type-label uppercase tracking-[0.08em] sm:tracking-[0.12em] leading-snug max-w-full w-fit theme-surface"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-text)',
                    animationDelay: '0ms',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-text)' }}
                  />
                  <span>{profile.eyebrow}</span>
                </div>

                <h1
                  className="hero-headline hero-fade-up mt-4 mb-4"
                  style={{
                    color: 'var(--text-primary)',
                    animationDelay: '90ms',
                  }}
                >
                  <span className="block sm:inline xl:block xl:whitespace-nowrap">
                    {t('hero.headlineLine1')}
                  </span>{' '}
                  <span className="block sm:inline xl:block xl:whitespace-nowrap text-gradient-accent">
                    {t('hero.headlineLine2')}
                  </span>{' '}
                  <span className="block sm:inline xl:block xl:whitespace-nowrap">
                    {t('hero.headlineLine3')}
                  </span>
                </h1>

                <div className="hero-fade-up" style={{ animationDelay: '180ms' }}>
                  <HeroTypingLine
                    prefix={t('hero.typingLabel')}
                    roles={
                      t('hero.typingRoles', { returnObjects: true }) as string[]
                    }
                  />
                </div>
              </div>

              {/* Group 2 (Mobile: 2nd | Desktop: Right full-height): Tall Arch Portrait with Breakout Head */}
              <div className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center flex justify-center lg:justify-end">
                <div
                  ref={heroParallaxRef}
                  className="relative w-full max-w-[264px] sm:max-w-[320px] lg:max-w-[360px] xl:max-w-[380px] pt-2 sm:pt-3 lg:pt-2 lg:-mt-6 xl:-mt-8 transition-transform duration-300 ease-out will-change-transform"
                >
                  {/* Soft Radial Glow behind the Arch */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-6 bottom-2 rounded-t-full rounded-b-[32px] blur-3xl opacity-55 -z-20 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--color-accent) 42%, transparent) 0%, transparent 72%)',
                    }}
                  />

                  {/* Arch Frame Stack */}
                  <div className="relative aspect-[3/4] w-full">
                    {/* Filled Arch Backdrop */}
                    <div
                      aria-hidden="true"
                      className="hero-arch-backdrop absolute inset-x-0 bottom-0 top-[14%] rounded-t-full rounded-b-[28px] shadow-xl pointer-events-none"
                    />

                    {/* Cutout Portrait (head breaks out above arch top; shoulders clip cleanly to rounded bottom) */}
                    <div className="relative w-full h-full rounded-b-[28px] overflow-hidden z-10 pointer-events-none">
                      {!heroCutoutFailed ? (
                        <img
                          src={PORTFOLIO_IMAGES.portraitCutout}
                          alt={t('hero.portraitAlt', { name: profile.name })}
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          onError={() => setHeroCutoutFailed(true)}
                          className="w-full h-full object-cover object-top select-none"
                        />
                      ) : (
                        <ResponsivePicture
                          asset={PORTFOLIO_IMAGES.portraitAsset}
                          customSrc={heroImgSrc}
                          alt={t('hero.portraitAlt', { name: profile.name })}
                          sizes="(max-width: 640px) 264px, (max-width: 1024px) 320px, 380px"
                          eager={true}
                          onError={handleHeroImgError}
                          className="w-full h-full block"
                          imgStyle={{
                            objectFit: 'cover',
                            objectPosition: '50% 20%',
                          }}
                        />
                      )}
                    </div>

                    {/* Floating Chip 1: Brand Identity (mid-left edge, clear of face) */}
                    <div
                      className="hero-chip-float absolute left-0 -translate-x-2 sm:-translate-x-5 top-[58%] z-20 inline-flex items-center gap-2 px-3 py-2 sm:px-3.5 sm:py-2 rounded-full type-caption font-semibold whitespace-nowrap shadow-lg backdrop-blur-md theme-surface"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Sparkles
                        aria-hidden="true"
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      />
                      <span>{t('hero.chipBrandIdentity')}</span>
                    </div>

                    {/* Floating Chip 2: Available for Projects (bottom-right edge, clear of face) */}
                    <div
                      className="hero-chip-float-alt absolute right-0 translate-x-2 sm:translate-x-5 bottom-[9%] z-20 inline-flex items-center gap-2 px-3 py-2 sm:px-3.5 sm:py-2 rounded-full type-caption font-semibold whitespace-nowrap shadow-lg backdrop-blur-md theme-surface"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-text)',
                          boxShadow: '0 0 8px var(--glow-shadow)',
                        }}
                      />
                      <span>{t('hero.chipAvailable')}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Group 3 (Mobile: 3rd | Desktop: Left bottom): Description, CTAs & Social Links */}
              <div className="order-3 lg:col-start-1 lg:row-start-2 lg:self-start flex flex-col min-w-0">
                <p
                  className="type-subtitle hero-fade-up mt-0 lg:mt-4"
                  style={{
                    color: 'var(--text-secondary)',
                    animationDelay: '260ms',
                  }}
                >
                  {t('hero.subtitle')}
                </p>

                {/* Primary & Secondary CTAs (min 44x44px touch targets) */}
                <div
                  className="hero-fade-up mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5"
                  style={{ animationDelay: '340ms' }}
                >
                  <GlowButton
                    type="button"
                    onClick={() => scrollToSection('projects')}
                    className="inline-flex items-center justify-center gap-2.5 px-7 min-h-[50px] rounded-xl type-button whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent-bg)',
                      color: 'var(--accent-on-bg)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <span>{t('hero.ctaPrimary')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </GlowButton>
                  <GlowButton
                    type="button"
                    onClick={() => scrollToSection('contact')}
                    className="inline-flex items-center justify-center px-7 min-h-[50px] rounded-xl type-button whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    {t('hero.ctaSecondary')}
                  </GlowButton>
                </div>

                {/* Compact Social Links */}
                <nav
                  aria-label={t('hero.socialAriaLabel')}
                  className="hero-fade-up mt-6 flex flex-wrap items-center gap-x-5 gap-y-1"
                  style={{ animationDelay: '420ms' }}
                >
                  {[
                    { label: 'Behance', href: profile.socials.behance },
                    { label: 'Instagram', href: profile.socials.instagram },
                    { label: 'Fiverr', href: profile.socials.fiverr },
                    { label: 'LinkedIn', href: profile.socials.linkedin },
                  ].map((social) => (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="interactive-hover inline-flex items-center gap-1 min-h-[44px] type-caption font-semibold hover:opacity-100"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>{social.label}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      />
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        </section>

        {/* 3. MARQUEE STRIP */}
        <section
          aria-label={t('marquee.ariaLabel')}
          className="py-4 overflow-hidden select-none"
          style={{
            backgroundColor: 'var(--accent-bg)',
            color: 'var(--accent-on-bg)',
            borderTop: '1px solid var(--accent-border)',
            borderBottom: '1px solid var(--accent-border)',
          }}
        >
          <div className="animate-marquee flex items-center type-label tracking-[0.16em] uppercase">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1 ? 'true' : undefined}
                className="flex items-center shrink-0"
              >
                {[...marqueeItems, ...marqueeItems].map((item, index) => (
                  <div key={`${copy}-${index}`} className="flex items-center shrink-0">
                    <span className="px-6">{item}</span>
                    <span aria-hidden="true">✦</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* 4. ABOUT ME SECTION */}
        <section
          id="about"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-section-alt)',
            color: 'var(--text-primary)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="site-container">
            <div className="max-w-[1200px] mx-auto">
              {/* Row 1: Centered Header */}
              <Reveal>
                <div className="max-w-2xl mx-auto text-center mb-10 lg:mb-14">
                  <h2 className="type-h2 text-balance" style={{ color: 'var(--text-primary)' }}>
                    <span className="text-gradient-accent">{t('about.heading')}</span>
                  </h2>
                  <p
                    className="type-subtitle mx-auto mt-4 text-balance"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t('about.subtitle')}
                  </p>
                </div>
              </Reveal>

              {/* Row 2: Main 2-Column Content (7 left / 5 right on desktop) */}
              <Reveal delayMs={80}>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                  {/* Left Column: Greeting, Bio, Thin-Bordered Quote Box & 2 Action Buttons */}
                  <div className="lg:col-span-7 flex flex-col justify-center order-2 lg:order-1">
                    <h3
                      className="type-subheading text-balance"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t('about.greetingPrefix')}{' '}
                      <span className="text-gradient-accent">
                        {profile.wordmark}
                      </span>
                    </h3>

                    <p
                      className="type-body mt-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {profile.bio1}
                    </p>

                    <p
                      className="type-body mt-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {profile.bio2}
                    </p>

                    {/* Thin All-Around Bordered Italic Quote Box (no thick left bar) */}
                    <GlowCard
                      interactive
                      glowSize={220}
                      className="mt-6 px-5 py-4 rounded-2xl max-w-[65ch] theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <p
                        className="type-body italic"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        &ldquo;{t('about.quote')}&rdquo;
                      </p>
                    </GlowCard>

                    {/* 2 Side-by-Side Action Buttons */}
                    <div className="mt-8 flex flex-wrap items-center gap-3.5 sm:gap-4">
                      <GlowButton
                        type="button"
                        onClick={() => scrollToSection('projects')}
                        className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 rounded-full type-button"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          color: 'var(--accent-on-bg)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <span>{t('about.ctaPrimary')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </GlowButton>

                      <GlowButton
                        type="button"
                        onClick={() => scrollToSection('contact')}
                        className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 rounded-full type-button"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-strong)',
                        }}
                      >
                        <Mail className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                        <span>{t('about.ctaSecondary')}</span>
                      </GlowButton>
                    </div>
                  </div>

                  {/* Right Column: Circular Profile Photo (256px mobile / 320px desktop) */}
                  <div className="lg:col-span-5 flex justify-center lg:justify-end order-1 lg:order-2">
                    <div
                      className="group relative flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4"
                      tabIndex={0}
                      role="img"
                      aria-label={t('about.portraitRoleLabel', { name: profile.name })}
                      style={{ outlineColor: 'var(--accent-text)' }}
                    >
                      {/* Soft Blurred Ambient Glow Halo behind portrait */}
                      <div
                        aria-hidden="true"
                        className="absolute -inset-4 sm:-inset-6 rounded-full blur-3xl opacity-55 transition-opacity duration-500 group-hover:opacity-80 group-focus-visible:opacity-80 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 48%, transparent) 0%, transparent 72%)',
                        }}
                      />

                      {/* Thin Gradient Frame Ring (strictly using site palette) */}
                      <div
                        className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full p-[3px] shadow-xl transition-transform duration-500 ease-out group-hover:-translate-y-1"
                        style={{
                          background:
                            'linear-gradient(135deg, var(--color-accent) 0%, color-mix(in srgb, var(--accent-text) 60%, var(--color-accent)) 100%)',
                          boxShadow: '0 20px 48px -18px var(--glow-shadow)',
                        }}
                      >
                        <div
                          className="w-full h-full rounded-full overflow-hidden theme-surface"
                          style={{ backgroundColor: 'var(--accent-bg)' }}
                        >
                          <ResponsivePicture
                            asset={PORTFOLIO_IMAGES.portraitAsset}
                            customSrc={heroImgSrc}
                            alt={t('about.portraitAlt', { name: profile.name })}
                            sizes="(max-width: 640px) 256px, 320px"
                            onError={handleHeroImgError}
                            className="w-full h-full block transition-transform duration-500 ease-out group-hover:scale-105 group-focus-visible:scale-105"
                            imgStyle={{
                              objectFit: 'cover',
                              objectPosition: '50% 50%',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>

              {/* Row 3: 3 Interactive Stat Cards (56px top spacing) */}
              <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                {stats.map((stat, idx) => {
                  const StatIcon =
                    stat.icon === 'clock'
                      ? Clock
                      : stat.icon === 'layers'
                        ? Layers
                        : Award;

                  return (
                    <Reveal key={stat.icon} delayMs={120 + idx * 70}>
                      <GlowCard
                        interactive
                        glowSize={240}
                        role="button"
                        tabIndex={0}
                        onClick={() => scrollToSection(stat.targetSection)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            scrollToSection(stat.targetSection);
                          }
                        }}
                        aria-label={t('about.statAriaLabel', {
                          value: stat.value,
                          label: stat.label,
                          section: t(`nav.${stat.targetSection}`),
                        })}
                        className="group h-full p-6 rounded-[24px] flex flex-col justify-between gap-6 cursor-pointer shadow-sm"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {/* Top Row: Soft circular icon left + large bold tabular-nums figure right */}
                        <div className="flex items-start justify-between gap-4">
                          <div
                            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              border: '1px solid var(--accent-border)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            <StatIcon className="w-5 h-5" aria-hidden="true" />
                          </div>

                          <div
                            className="type-metric"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {stat.value}
                          </div>
                        </div>

                        {/* Bottom Row: Bold uppercase label + 1-line caption + diagonal arrow bottom-right */}
                        <div className="flex items-end justify-between gap-3">
                          <div className="min-w-0">
                            <div
                              className="type-label uppercase font-bold tracking-[0.08em]"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {stat.label}
                            </div>
                            <p
                              className="type-caption mt-1 truncate"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {stat.caption}
                            </p>
                          </div>

                          <ArrowUpRight
                            aria-hidden="true"
                            className="w-5 h-5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-focus-visible:translate-x-0.5 group-focus-visible:-translate-y-0.5"
                            style={{ color: 'var(--accent-text)' }}
                          />
                        </div>
                      </GlowCard>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 5. SERVICES SECTION */}
        <section
          id="services"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="site-container">
            <Reveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 lg:mb-12">
                <div>
                  <div
                    className="type-label uppercase tracking-[0.12em] mb-3"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {t('services.eyebrow')}
                  </div>
                  <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                    {t('services.heading')}
                  </h2>
                </div>
                <p
                  className="type-subtitle md:max-w-md"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('services.subtitle')}
                </p>
              </div>
            </Reveal>

            {/* 1 col mobile -> 2 cols tablet -> 3 cols desktop */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((service, index) => (
                <Reveal key={service.id} delayMs={index * 60}>
                  <GlowCard
                    interactive
                    onClick={() => setSelectedServiceId(service.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedServiceId(service.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={t('services.cardAriaLabel', { title: service.title })}
                    className="h-full p-6 sm:p-8 rounded-[24px] flex flex-col justify-between cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center theme-surface"
                          style={{
                            backgroundColor: 'var(--bg-section-alt)',
                            border: '1px solid var(--accent-border)',
                          }}
                        >
                          {getServiceIcon(service.id)}
                        </div>
                        <span
                          className="type-label font-extrabold tabular-nums"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          {service.number}
                        </span>
                      </div>

                      <h3
                        className="type-h3 mt-6"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {service.title}
                      </h3>

                      <p
                        className="type-body mt-4"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {service.description}
                      </p>

                      <div
                        className="mt-6 pt-5 space-y-2 theme-surface"
                        style={{ borderTop: '1px solid var(--border-subtle)' }}
                      >
                        {service.deliverables.slice(0, 3).map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 type-caption"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Check
                              className="w-4 h-4 shrink-0"
                              style={{ color: 'var(--accent-text)' }}
                            />
                            <span className="truncate">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div
                      className="mt-6 pt-5 flex items-center justify-between gap-4 theme-surface"
                      style={{ borderTop: '1px solid var(--border-subtle)' }}
                    >
                      <span
                        className="type-caption font-semibold px-3 py-1.5 rounded-lg"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {service.timeline}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 px-2 min-h-[44px] type-button"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        <span>{t('services.learnMore')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 6. SELECTED PROJECTS */}
        <section
          id="projects"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-section-alt)',
            color: 'var(--text-primary)',
            borderTop: '1px solid var(--border-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="site-container">
            <Reveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                  <div
                    className="inline-flex items-center px-3 py-1 rounded-full type-label uppercase tracking-[0.12em] mb-3 theme-surface"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {t('work.eyebrow')}
                  </div>
                  <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                    {t('work.heading')}
                  </h2>
                </div>
                <p
                  className="type-subtitle md:max-w-md"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('work.subtitle')}
                </p>
              </div>
            </Reveal>

            {/* Category Filter Chips (min 44px height + Edge Glow) */}
            <div
              role="group"
              aria-label={t('work.filterLabel')}
              className="flex flex-wrap items-center gap-3 pb-8 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              {categories.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <GlowButton
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveCategory(cat)}
                    className="px-5 min-h-[44px] rounded-full type-button whitespace-nowrap"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--accent-bg)',
                            color: 'var(--accent-on-bg)',
                            border: '1px solid var(--accent-bg)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border-subtle)',
                          }
                    }
                  >
                    {t(`work.categories.${cat}`)}
                  </GlowButton>
                );
              })}
            </div>

            {/* Project Gallery Grid: 1 col mobile -> 2 cols tablet & desktop */}
            <div className="mt-8 lg:mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7">
              {filteredProjects.map((project, index) => (
                <Reveal key={project.id} delayMs={index * 60}>
                  <GlowCard
                    as="article"
                    interactive
                    onClick={() => setSelectedProjectId(project.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedProjectId(project.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={t('work.cardAriaLabel', { title: project.title })}
                    className="group cursor-pointer rounded-[24px] overflow-hidden flex flex-col justify-between h-full shadow-sm"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {/* Large Project Image Preview */}
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <ResponsivePicture
                        asset={project.imageAsset}
                        alt={t('work.imageAlt', {
                          title: project.title,
                          category: t(`work.categories.${project.category}`),
                        })}
                        sizes="(max-width: 768px) 92vw, 45vw"
                        className="w-full h-full interactive-hover"
                        imgStyle={{ objectFit: 'cover', objectPosition: '50% 50%' }}
                      />

                      {/* Category pill (dark backdrop + #62e4a4 text for WCAG AA contrast over photography) */}
                      <div
                        className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full type-label uppercase"
                        style={{
                          backgroundColor: 'var(--color-dark)',
                          color: 'var(--color-accent)',
                        }}
                      >
                        {t(`work.categories.${project.category}`)}
                      </div>

                      <div
                        className="absolute bottom-4 right-4 w-11 h-11 rounded-full flex items-center justify-center shadow-lg interactive-hover"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          color: 'var(--accent-on-bg)',
                        }}
                      >
                        <ArrowUpRight className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Project Details */}
                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                      <div>
                        <div
                          className="flex items-center justify-between type-caption mb-2"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <span>{project.clientPlaceholder}</span>
                          <span className="tabular-nums font-semibold">{project.year}</span>
                        </div>

                        <h3
                          className="type-h3"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {project.title}
                        </h3>

                        <p
                          className="type-body mt-4 line-clamp-2"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {project.summary}
                        </p>
                      </div>

                      <div
                        className="mt-6 pt-4 flex flex-wrap items-center gap-2 theme-surface"
                        style={{ borderTop: '1px solid var(--border-subtle)' }}
                      >
                        {project.deliverables.slice(0, 3).map((item, dIdx) => (
                          <span
                            key={dIdx}
                            className="type-caption px-3 py-1 rounded-md"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 7. DESIGN PROCESS */}
        <section
          id="process"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="site-container">
            <Reveal>
              <div className="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
                <div
                  className="type-label uppercase tracking-[0.12em] mb-3"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('process.eyebrow')}
                </div>
                <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                  {t('process.heading')}
                </h2>
                <p
                  className="type-subtitle mx-auto mt-4"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('process.subtitle')}
                </p>
              </div>
            </Reveal>

            {/* 1 col mobile -> 2 cols tablet -> 4 cols desktop */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
              {processSteps.map((step, index) => (
                <Reveal key={step.step} delayMs={index * 70}>
                  <GlowCard
                    interactive
                    className="h-full p-6 sm:p-8 rounded-[24px] flex flex-col justify-between"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span
                          className="type-step"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          {step.step}
                        </span>
                        <span
                          className="type-caption font-semibold px-3 py-1 rounded-full"
                          style={{
                            backgroundColor: 'var(--bg-section-alt)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          {step.duration}
                        </span>
                      </div>

                      <h3
                        className="type-h3"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {step.name}
                      </h3>

                      <p
                        className="type-body mt-4"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {step.summary}
                      </p>
                    </div>

                    <div
                      className="mt-6 pt-5 space-y-2.5 theme-surface"
                      style={{ borderTop: '1px solid var(--border-subtle)' }}
                    >
                      {step.activities.map((act, aIdx) => (
                        <div
                          key={aIdx}
                          className="flex items-start gap-2 type-caption"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Check
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: 'var(--accent-text)' }}
                          />
                          <span>{act}</span>
                        </div>
                      ))}
                    </div>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 8. CONTACT SECTION */}
        <section
          id="contact"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-section-alt)',
            color: 'var(--text-primary)',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div className="site-container">
            {/* Estimated Budget / Brand Design Packages */}
            <Reveal>
              <div className="mb-16 lg:mb-20">
                <div className="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
                  <div
                    className="inline-flex items-center px-3.5 py-1.5 rounded-full type-label uppercase tracking-[0.12em] mb-3 theme-surface"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {t('pricing.eyebrow')}
                  </div>
                  <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                    {t('pricing.heading')}
                  </h2>
                  <p
                    className="type-subtitle mx-auto mt-4"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t('pricing.subtitle')}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
                  {pricingPackages.map((pkg) => {
                    const isFeatured = Boolean(pkg.featured);
                    const isSelected = formState.budgetId === pkg.id;
                    return (
                      <GlowCard
                        key={pkg.id}
                        interactive
                        glowSize={240}
                        className={`relative p-6 sm:p-8 rounded-[24px] flex flex-col justify-between ${
                          isFeatured ? 'shadow-xl' : 'shadow-sm'
                        }`}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          border: isFeatured
                            ? '1.5px solid var(--accent-border)'
                            : isSelected
                              ? '1.5px solid var(--border-strong)'
                              : '1px solid var(--border-subtle)',
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 mb-5">
                            <span
                              className="type-label uppercase tracking-[0.14em]"
                              style={{
                                color: isFeatured ? 'var(--accent-text)' : 'var(--text-secondary)',
                              }}
                            >
                              {pkg.name}
                            </span>
                            {pkg.badge && (
                              <span
                                className="px-3 py-1 rounded-full type-caption font-bold tracking-wide whitespace-nowrap shrink-0"
                                style={{
                                  backgroundColor: 'var(--accent-bg)',
                                  color: 'var(--accent-on-bg)',
                                }}
                              >
                                {pkg.badge}
                              </span>
                            )}
                          </div>

                          <div className="mb-4">
                            <div
                              className="type-caption font-medium"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {pkg.priceLabel}
                            </div>
                            <div
                              className="type-price mt-1.5"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {pkg.price}
                            </div>
                          </div>

                          <p
                            className="type-body"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {pkg.tagline}
                          </p>

                          <div
                            className="mt-6 pt-6 space-y-3 theme-surface"
                            style={{ borderTop: '1px solid var(--border-subtle)' }}
                          >
                            <div
                              className="type-label uppercase tracking-[0.08em]"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {t('pricing.includes')}
                            </div>
                            {pkg.features.map((feature, fIdx) => (
                              <div
                                key={fIdx}
                                className="flex items-center gap-2.5 type-caption"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                <Check
                                  className="w-4 h-4 shrink-0"
                                  style={{ color: 'var(--accent-text)' }}
                                />
                                <span>{feature}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <GlowButton
                          type="button"
                          onClick={() => {
                            setFormState((prev) => ({ ...prev, budgetId: pkg.id }));
                            const formEl = document.getElementById('inquiry-form');
                            if (formEl) {
                              formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                          }}
                          className="mt-8 w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl type-button"
                          style={
                            isFeatured
                              ? {
                                  backgroundColor: 'var(--accent-bg)',
                                  color: 'var(--accent-on-bg)',
                                  border: '1px solid var(--accent-border)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-section-alt)',
                                  color: 'var(--text-primary)',
                                  border: '1px solid var(--border-strong)',
                                }
                          }
                        >
                          <span>{pkg.ctaLabel}</span>
                          <ArrowRight className="w-4 h-4" />
                        </GlowButton>
                      </GlowCard>
                    );
                  })}
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div id="inquiry-form" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                {/* Left Column: Direct Channels */}
                <div className="lg:col-span-5 flex flex-col justify-between">
                  <div>
                    <div
                      className="inline-flex items-center px-3 py-1 rounded-full type-label uppercase tracking-[0.12em] mb-3 theme-surface"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        border: '1px solid var(--accent-border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {t('contact.eyebrow')}
                    </div>

                    <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                      {t('contact.heading')}
                    </h2>

                    <p
                      className="type-subtitle mt-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t('contact.subtitle')}
                    </p>

                    <div className="mt-8 space-y-4">
                      {/* WhatsApp Direct */}
                      <GlowAnchor
                        href={profile.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-4"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          color: 'var(--accent-on-bg)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--color-dark)',
                              color: 'var(--color-accent)',
                            }}
                          >
                            <span aria-hidden="true" className="whatsapp-icon w-5 h-5 shrink-0" />
                          </div>
                          <div className="min-w-0">
                            <div className="type-label uppercase opacity-80">
                              {t('contact.whatsappDirect')}
                            </div>
                            <div className="type-h4 truncate">
                              {profile.whatsappNumber}
                            </div>
                          </div>
                        </div>
                        <ArrowUpRight className="w-5 h-5 shrink-0" />
                      </GlowAnchor>

                      {/* Email Direct */}
                      <GlowCard
                        interactive={false}
                        className="p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--color-dark)',
                              color: 'var(--color-accent)',
                            }}
                          >
                            <Mail className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className="type-label uppercase"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {t('contact.directEmail')}
                            </div>
                            <a
                              href={`mailto:${profile.email}`}
                              className="type-h4 block truncate interactive-hover hover:underline"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {profile.email}
                            </a>
                          </div>
                        </div>
                        <GlowButton
                          type="button"
                          onClick={handleCopyEmail}
                          className="w-11 h-11 rounded-xl inline-flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-section-alt)',
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border-subtle)',
                          }}
                          aria-label={t('contact.copyEmailAria')}
                          title={t('contact.copyEmailTitle')}
                        >
                          {copiedEmail ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </GlowButton>
                      </GlowCard>
                    </div>

                    {/* Social Links */}
                    <div
                      className="mt-8 pt-6 theme-surface"
                      style={{ borderTop: '1px solid var(--border-subtle)' }}
                    >
                      <div
                        className="type-label uppercase mb-3"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {t('contact.socialsHeading')}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {[
                          { label: 'Behance', url: profile.socials.behance },
                          { label: 'Instagram', url: profile.socials.instagram },
                          { label: 'Fiverr', url: profile.socials.fiverr },
                          { label: 'LinkedIn', url: profile.socials.linkedin },
                        ].map((soc) => (
                          <GlowAnchor
                            key={soc.label}
                            href={soc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl type-button"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <span>{soc.label}</span>
                            <ArrowUpRight
                              className="w-3.5 h-3.5"
                              style={{ color: 'var(--accent-text)' }}
                            />
                          </GlowAnchor>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Project Inquiry Form */}
                <GlowCard
                  interactive={false}
                  className="lg:col-span-7 p-6 sm:p-10 rounded-[28px] shadow-lg"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {formSubmitted ? (
                    <div className="py-10 text-center flex flex-col items-center">
                      <div
                        className="w-16 h-16 rounded-full flex items-center justify-center mb-5"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        <CheckCircle2 className="w-9 h-9" />
                      </div>
                      <h3 className="type-h3" style={{ color: 'var(--text-primary)' }}>
                        {t('contact.successHeading')}
                      </h3>
                      <p
                        className="type-body mt-4 max-w-md"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {t('contact.successBodyBefore')}{' '}
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formState.name}
                        </span>
                        {t('contact.successBodyMiddle')}{' '}
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {selectedServiceLabel}
                        </span>{' '}
                        {t('contact.successBodyAfter')}
                      </p>

                      <div
                        className="mt-8 p-5 rounded-2xl w-full max-w-md text-left theme-surface"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <p
                          className="type-caption mb-3"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {t('contact.successWhatsAppPrompt')}
                        </p>
                        <GlowAnchor
                          href={constructWhatsAppUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 w-full min-h-[48px] px-5 rounded-xl type-button"
                          style={{
                            backgroundColor: 'var(--accent-bg)',
                            color: 'var(--accent-on-bg)',
                          }}
                        >
                          <span aria-hidden="true" className="whatsapp-icon w-4 h-4 shrink-0" />
                          <span>{t('contact.successWhatsAppCta')}</span>
                        </GlowAnchor>
                      </div>

                      <GlowButton
                        type="button"
                        onClick={() => {
                          setFormSubmitted(false);
                          setFormState({
                            name: '',
                            email: '',
                            serviceId: services[0]?.id || 'brand-identity',
                            budgetId: pricingPackages[1]?.id || 'growth',
                            message: '',
                          });
                        }}
                        className="mt-6 min-h-[44px] px-4 rounded-xl type-button"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        {t('contact.sendAnother')}
                      </GlowButton>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
                      <div>
                        <h3 className="type-h3" style={{ color: 'var(--text-primary)' }}>
                          {t('contact.formHeading')}
                        </h3>
                        <p
                          className="type-caption mt-4"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {t('contact.formSubtitle')}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Name */}
                        <div>
                          <label
                            htmlFor="name"
                            className="block type-label uppercase mb-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {t('contact.labelName')}
                          </label>
                          <input
                            type="text"
                            id="name"
                            name="name"
                            value={formState.name}
                            onChange={(e) => {
                              setFormState({ ...formState, name: e.target.value });
                              if (formErrors.name) {
                                setFormErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.name;
                                  return next;
                                });
                              }
                            }}
                            placeholder={t('contact.placeholderName')}
                            className="w-full px-4 min-h-[48px] rounded-xl type-input interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: formErrors.name
                                ? '2px solid var(--accent-text)'
                                : '1px solid var(--border-subtle)',
                            }}
                          />
                          {formErrors.name && (
                            <p
                              className="mt-1.5 flex items-center gap-1.5 type-caption font-semibold"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{t(`errors.${formErrors.name}`)}</span>
                            </p>
                          )}
                        </div>

                        {/* Email */}
                        <div>
                          <label
                            htmlFor="email"
                            className="block type-label uppercase mb-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {t('contact.labelEmail')}
                          </label>
                          <input
                            type="email"
                            id="email"
                            name="email"
                            value={formState.email}
                            onChange={(e) => {
                              setFormState({ ...formState, email: e.target.value });
                              if (formErrors.email) {
                                setFormErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.email;
                                  return next;
                                });
                              }
                            }}
                            placeholder={t('contact.placeholderEmail')}
                            className="w-full px-4 min-h-[48px] rounded-xl type-input interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: formErrors.email
                                ? '2px solid var(--accent-text)'
                                : '1px solid var(--border-subtle)',
                            }}
                          />
                          {formErrors.email && (
                            <p
                              className="mt-1.5 flex items-center gap-1.5 type-caption font-semibold"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{t(`errors.${formErrors.email}`)}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Primary Service */}
                        <div>
                          <label
                            htmlFor="serviceType"
                            className="block type-label uppercase mb-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {t('contact.labelService')}
                          </label>
                          <select
                            id="serviceType"
                            name="serviceType"
                            value={formState.serviceId}
                            onChange={(e) =>
                              setFormState({ ...formState, serviceId: e.target.value })
                            }
                            className="w-full px-4 min-h-[48px] rounded-xl type-input interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            {services.map((service) => (
                              <option key={service.id} value={service.id}>
                                {service.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Budget Tier */}
                        <div>
                          <label
                            htmlFor="budget"
                            className="block type-label uppercase mb-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {t('contact.labelBudget')}
                          </label>
                          <select
                            id="budget"
                            name="budget"
                            value={formState.budgetId}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                budgetId: e.target.value as 'starter' | 'growth' | 'premium',
                              })
                            }
                            className="w-full px-4 min-h-[48px] rounded-xl type-input interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            {pricingPackages.map((pkg) => (
                              <option key={pkg.id} value={pkg.id}>
                                {pkg.budgetOption}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Message */}
                      <div>
                        <label
                          htmlFor="message"
                          className="block type-label uppercase mb-2"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {t('contact.labelMessage')}
                        </label>
                        <textarea
                          id="message"
                          name="message"
                          rows={4}
                          value={formState.message}
                          onChange={(e) => {
                            setFormState({ ...formState, message: e.target.value });
                            if (formErrors.message) {
                              setFormErrors((prev) => {
                                const next = { ...prev };
                                delete next.message;
                                return next;
                              });
                            }
                          }}
                          placeholder={t('contact.placeholderMessage')}
                          className="w-full p-4 rounded-xl type-input interactive-hover"
                          style={{
                            backgroundColor: 'var(--bg-section-alt)',
                            color: 'var(--text-primary)',
                            border: formErrors.message
                              ? '2px solid var(--accent-text)'
                              : '1px solid var(--border-subtle)',
                          }}
                        />
                        {formErrors.message && (
                          <p
                            className="mt-1.5 flex items-center gap-1.5 type-caption font-semibold"
                            style={{ color: 'var(--accent-text)' }}
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t(`errors.${formErrors.message}`)}</span>
                          </p>
                        )}
                      </div>

                      {/* Submit Button */}
                      <GlowButton
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-8 rounded-xl type-button"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          color: 'var(--accent-on-bg)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <span>{t('contact.submit')}</span>
                        <Send className="w-4 h-4" />
                      </GlowButton>
                    </form>
                  )}
                </GlowCard>
              </div>
            </Reveal>
          </div>
        </section>
        </>
        )}
      </main>

      {/* 9. FOOTER */}
      <footer
        className="py-12 sm:py-16 theme-surface"
        style={{
          backgroundColor: 'var(--bg-surface-deep)',
          color: 'var(--text-secondary)',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div className="site-container">
          <div
            className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-8 theme-surface"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <div>
              <a
                href={buildLocalizedPath(locale, '/', '', '#hero')}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('hero');
                }}
                className="inline-flex items-center gap-2 type-wordmark min-h-[44px] interactive-hover interactive-press"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>{profile.wordmark.replace('.', '')}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-bg)' }}
                />
              </a>
              <p className="type-caption mt-2 max-w-sm">
                {t('footer.tagline')}
              </p>
            </div>

            <nav aria-label={t('nav.footerLabel')} className="flex flex-wrap items-center gap-4 sm:gap-5">
              {NAV_ITEMS.map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  className={`nav-link ${!route.isNotFound && activeSection === nav.id ? 'is-active' : ''}`}
                >
                  {t(nav.labelKey)}
                </button>
              ))}
            </nav>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 type-caption text-center sm:text-left">
            <p>
              {t('footer.copyright', {
                year: new Date().getFullYear(),
                brand: profile.wordmark.replace('.', ''),
              })}
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 sm:gap-4">
              <span>{profile.location}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <GlowButton
                type="button"
                onClick={() => scrollToSection('hero')}
                className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl type-button whitespace-nowrap"
                style={{
                  color: 'var(--accent-text)',
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span>{t('footer.backToTop')}</span>
                <ChevronUp className="w-4 h-4" />
              </GlowButton>
            </div>
          </div>
        </div>
      </footer>

      {/* PROJECT LIGHTBOX MODAL */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProjectId(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 backdrop-blur-md"
          style={{ backgroundColor: 'var(--backdrop-scrim)' }}
        >
          <div
            className="rounded-[28px] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden theme-surface"
            style={{
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <div
              className="px-6 py-4 sm:px-8 flex items-center justify-between gap-4 shrink-0 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div>
                <span
                  className="type-label uppercase tabular-nums"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t(`work.categories.${selectedProject.category}`)} · {selectedProject.year}
                </span>
                <h3
                  id="project-modal-title"
                  className="type-h3 mt-0.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedProject.title}
                </h3>
              </div>
              <GlowButton
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label={t('work.modalCloseAria')}
              >
                <X className="w-5 h-5" />
              </GlowButton>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
              <div
                className="rounded-2xl overflow-hidden aspect-[4/3]"
                style={{
                  backgroundColor: 'var(--bg-section-alt)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ResponsivePicture
                  asset={selectedProject.imageAsset}
                  alt={t('work.imageAlt', {
                    title: selectedProject.title,
                    category: t(`work.categories.${selectedProject.category}`),
                  })}
                  sizes="(max-width: 768px) 92vw, 800px"
                  className="w-full h-full"
                  imgStyle={{ objectFit: 'cover', objectPosition: '50% 50%' }}
                />
              </div>

              <div>
                <h4
                  className="type-h4 mb-4"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('work.modalOverview')}
                </h4>
                <p
                  className="type-body"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {selectedProject.description}
                </p>
              </div>

              <div>
                <h4
                  className="type-h4 mb-4"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('work.modalDeliverables')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {selectedProject.deliverables.map((deliv, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl type-caption flex items-center gap-2 theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <Check
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      />
                      <span className="break-words">{deliv}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4
                  className="type-h4 mb-4"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('work.modalPalette')}
                </h4>
                <div className="flex flex-wrap items-center gap-3">
                  {selectedProject.palette.map((hex, pIdx) => (
                    <div
                      key={pIdx}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div
                        className="w-5 h-5 rounded-md"
                        style={{
                          backgroundColor: hex,
                          border: '1px solid var(--border-subtle)',
                        }}
                      />
                      <span
                        className="type-caption uppercase"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="px-6 py-4 sm:px-8 flex flex-wrap items-center justify-between gap-3 shrink-0 theme-surface"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>
                {selectedProject.clientPlaceholder}
              </span>
              <GlowButton
                type="button"
                onClick={() => {
                  setSelectedProjectId(null);
                  scrollToSection('contact');
                }}
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl type-button"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-on-bg)',
                }}
              >
                <span>{t('work.modalCta')}</span>
                <ArrowRight className="w-4 h-4" />
              </GlowButton>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE DETAILS MODAL */}
      {selectedService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedServiceId(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 backdrop-blur-md"
          style={{ backgroundColor: 'var(--backdrop-scrim)' }}
        >
          <div
            className="rounded-[28px] w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden theme-surface"
            style={{
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <div
              className="px-6 py-4 flex items-center justify-between gap-4 shrink-0 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {getServiceIcon(selectedService.id)}
                </div>
                <div>
                  <span
                    className="type-label uppercase tabular-nums"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {t('services.modalDiscipline', { number: selectedService.number })}
                  </span>
                  <h3
                    id="service-modal-title"
                    className="type-h3"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {selectedService.title}
                  </h3>
                </div>
              </div>
              <GlowButton
                type="button"
                onClick={() => setSelectedServiceId(null)}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label={t('services.modalCloseAria')}
              >
                <X className="w-5 h-5" />
              </GlowButton>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <p className="type-body" style={{ color: 'var(--text-secondary)' }}>
                {selectedService.description}
              </p>

              <div>
                <h4
                  className="type-h4 mb-4"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('services.modalIncluded')}
                </h4>
                <div className="space-y-2">
                  {selectedService.deliverables.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl flex items-center gap-2.5 type-caption theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <Check
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="flex items-center justify-between p-4 rounded-xl type-caption theme-surface"
                style={{
                  backgroundColor: 'var(--bg-section-alt)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>{t('services.modalTimeline')}</span>
                <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
                  {selectedService.timeline}
                </span>
              </div>
            </div>

            <div
              className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0 theme-surface"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <GlowButton
                type="button"
                onClick={() => setSelectedServiceId(null)}
                className="min-h-[44px] px-4 rounded-xl type-button"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t('services.modalClose')}
              </GlowButton>
              <GlowButton
                type="button"
                onClick={() => {
                  const sId = selectedService.id;
                  setSelectedServiceId(null);
                  setFormState((prev) => ({ ...prev, serviceId: sId }));
                  scrollToSection('contact');
                }}
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl type-button"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-on-bg)',
                }}
              >
                <span>{t('services.modalBook')}</span>
                <ArrowRight className="w-4 h-4" />
              </GlowButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
