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
  MessageCircle,
  Mail,
  Send,
  Sliders,
  CheckCircle2,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import {
  DESIGNER_PROFILE,
  PORTFOLIO_IMAGES,
  MARQUEE_ITEMS,
  STATS,
  SERVICES,
  PROJECTS,
  PROCESS_STEPS,
  type Project,
  type Service,
  type ResponsiveImageAsset,
} from './portfolioData';
import { GlowAnchor, GlowButton, GlowCard } from './components/GlowCard';
import { ThemeToggle } from './components/ThemeToggle';

const NAV_ITEMS = [
  { id: 'hero', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Services' },
  { id: 'projects', label: 'Projects' },
  { id: 'process', label: 'Process' },
  { id: 'contact', label: 'Contact' },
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
      { threshold: 0.1, rootMargin: '0px 0px -32px 0px' }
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [heroImgSrc, setHeroImgSrc] = useState<string>(
    DESIGNER_PROFILE.portrait || PORTFOLIO_IMAGES.portraitAsset.fallback
  );

  useEffect(() => {
    if (DESIGNER_PROFILE.portrait) {
      setHeroImgSrc(DESIGNER_PROFILE.portrait);
    }
  }, [DESIGNER_PROFILE.portrait]);

  // Track active section in navbar via IntersectionObserver
  useEffect(() => {
    if (typeof window === 'undefined') return;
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
      { threshold: [0.25, 0.5], rootMargin: '-80px 0px -35% 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Close open modals with Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedProject) setSelectedProject(null);
      else if (selectedService) setSelectedService(null);
      else if (showGuideModal) setShowGuideModal(false);
      else if (mobileMenuOpen) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProject, selectedService, showGuideModal, mobileMenuOpen]);

  const handleHeroImgError = () => {
    const fallbacks = [
      PORTFOLIO_IMAGES.portraitAsset.fallback,
      '/images/profile-portrait-800.webp',
      '/assets/aistudio/file_000000000c089211b201e7b0f01138d4_fc19beff.png',
    ];
    const currentIndex = fallbacks.indexOf(heroImgSrc);
    const nextFallback = fallbacks[currentIndex + 1] || fallbacks[0];
    if (nextFallback && nextFallback !== heroImgSrc) {
      setHeroImgSrc(nextFallback);
    }
  };

  // Inquiry form state
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    serviceType: 'Brand Identity Design',
    budget: '$5,000 - $10,000',
    message: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formSubmitted, setFormSubmitted] = useState(false);

  const categories = ['All', 'Branding', 'Logo Design', 'Packaging', 'Digital Art'];

  const filteredProjects =
    activeCategory === 'All'
      ? PROJECTS
      : PROJECTS.filter((p) => p.category === activeCategory);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DESIGNER_PROFILE.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!formState.name.trim()) errors.name = 'Please provide your name';
    if (!formState.email.trim()) {
      errors.email = 'Please provide your email address';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email)) {
      errors.email = 'Please enter a valid email address';
    }
    if (!formState.message.trim()) {
      errors.message = 'Please share a brief summary of your project';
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
      `Hello ${DESIGNER_PROFILE.name}! My name is ${formState.name || 'a client'}. I am interested in ${formState.serviceType} (Budget: ${formState.budget}). Details: ${formState.message || 'Looking to discuss a new project.'}`
    );
    const cleanNumber = DESIGNER_PROFILE.whatsappNumber.replace(/[^0-9]/g, '');
    return `https://wa.me/${cleanNumber}?text=${text}`;
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    setActiveSection(id);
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
        <div className="site-container h-20 flex items-center justify-between gap-4 sm:gap-8">
          {/* Logo / Brand Wordmark */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('hero');
            }}
            className="interactive-hover interactive-press inline-flex items-center gap-2 text-xl sm:text-2xl font-extrabold tracking-[-0.5px] shrink-0 min-h-[44px]"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>{DESIGNER_PROFILE.wordmark.replace('.', '')}</span>
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: 'var(--accent-bg)',
                boxShadow: '0 0 12px var(--glow-shadow)',
              }}
            />
          </a>

          {/* Desktop Navigation Links with Sliding Underline & Active State */}
          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-3.5 xl:gap-5">
            {NAV_ITEMS.map((nav) => {
              const isActive = activeSection === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nav-link whitespace-nowrap shrink-0 ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Action Area: Theme Toggle, Config Guide, WhatsApp Button & Mobile Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <ThemeToggle />

            <GlowButton
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="hidden xl:inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full type-button whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
              title="View customization reference"
            >
              <Sliders className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              <span>Config Guide</span>
            </GlowButton>

            <GlowAnchor
              href={DESIGNER_PROFILE.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full type-button whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-on-bg)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </GlowAnchor>

            {/* Mobile menu toggle (>= 44x44px touch target) */}
            <GlowButton
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
              aria-label={mobileMenuOpen ? 'Close Menu' : 'Open Menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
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
            <nav className="site-container flex flex-col gap-2">
              {NAV_ITEMS.map((nav) => {
                const isActive = activeSection === nav.id;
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
                    {nav.label}
                  </button>
                );
              })}

              <div
                className="pt-4 mt-2 flex flex-col gap-3"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <GlowAnchor
                  href={DESIGNER_PROFILE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl type-button"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-on-bg)',
                  }}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp</span>
                </GlowAnchor>
                <GlowButton
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowGuideModal(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl type-button"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <Sliders className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  <span>Customization Guide</span>
                </GlowButton>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* 2. HERO SECTION */}
        <section
          id="hero"
          className="section-space theme-surface"
          style={{
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="site-container">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 lg:gap-12 items-center">
              {/* Left Column: Eyebrow, Headline, Value Prop & Actions */}
              <div className="md:col-span-7 flex flex-col justify-center">
                <div
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full type-label uppercase tracking-[0.12em] mb-6 w-fit theme-surface"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-text)' }}
                  />
                  <span>{DESIGNER_PROFILE.eyebrow}</span>
                </div>

                <h1
                  className="type-h1 text-balance"
                  style={{ color: 'var(--text-primary)' }}
                >
                  I Craft{' '}
                  <span className="text-gradient-accent">Visual Identities</span>{' '}
                  That Make Brands{' '}
                  <span className="text-gradient-accent">Unforgettable.</span>
                </h1>

                <p
                  className="type-subtitle mt-6"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Specializing in distinctive visual identities, logos, comprehensive branding systems, and modern digital artwork. I help visionary founders and creative studios stand out with disciplined craft and visual clarity.
                </p>

                {/* Primary & Secondary CTAs (min 44x44px touch targets) */}
                <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                  <GlowButton
                    type="button"
                    onClick={() => scrollToSection('projects')}
                    className="inline-flex items-center justify-center gap-2.5 px-7 min-h-[52px] rounded-xl type-button whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent-bg)',
                      color: 'var(--accent-on-bg)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <span>shakdsgn</span>
                    <ArrowRight className="w-4 h-4" />
                  </GlowButton>
                  <GlowButton
                    type="button"
                    onClick={() => scrollToSection('contact')}
                    className="inline-flex items-center justify-center px-7 min-h-[52px] rounded-xl type-button whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    Let's Collaborate
                  </GlowButton>
                </div>

                {/* Availability Status Row */}
                <div
                  className="mt-10 pt-6 flex flex-wrap items-center gap-3 type-caption theme-surface"
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-text)' }}
                  />
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {DESIGNER_PROFILE.availability}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{DESIGNER_PROFILE.location}</span>
                </div>
              </div>

              {/* Right Column: Tightly Cropped Headshot Card (580x580 native >= 2x of ~298px display) */}
              <div className="md:col-span-5 flex justify-center md:justify-end">
                <div className="relative w-full max-w-[330px]">
                  <div
                    aria-hidden="true"
                    className="absolute -inset-3 rounded-[32px] blur-2xl -z-10"
                    style={{
                      background:
                        'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 20%, transparent) 0%, transparent 70%)',
                    }}
                  />

                  <GlowCard
                    interactive={false}
                    className="rounded-[28px] p-4 shadow-xl"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {/* Full-fill 1:1 Square Portrait Frame */}
                    <div
                      className="relative aspect-square w-full rounded-[20px] overflow-hidden theme-surface"
                      style={{
                        backgroundColor: 'var(--accent-bg)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <ResponsivePicture
                        asset={PORTFOLIO_IMAGES.portraitAsset}
                        customSrc={heroImgSrc}
                        alt={`Foto profil ${DESIGNER_PROFILE.name} — Graphic Designer & Visual Artist`}
                        sizes="(max-width: 640px) 280px, (max-width: 1024px) 298px, 340px"
                        eager={true}
                        onError={handleHeroImgError}
                        className="w-full h-full block interactive-hover"
                        imgStyle={{
                          objectFit: 'cover',
                          objectPosition: '50% 50%',
                        }}
                      />
                    </div>

                    {/* Floating Info Row: Creative Designer */}
                    <div
                      className="mt-4 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 type-caption theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <Sparkles
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--accent-text)' }}
                        />
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          Creative Designer
                        </span>
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-md type-label uppercase"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        Q4 / 2026
                      </span>
                    </div>

                    {/* Floating Info Row: Available for Projects */}
                    <div
                      className="mt-2 px-4 py-3 rounded-2xl flex items-center gap-2.5 type-caption theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: 'var(--accent-text)' }}
                      />
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Available for Projects · Accepting Client Briefs
                      </span>
                    </div>
                  </GlowCard>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. MARQUEE STRIP */}
        <section
          aria-label="Discipline Marquee"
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
                {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, index) => (
                  <div key={`${copy}-${index}`} className="flex items-center shrink-0">
                    <span className="px-6">{item}</span>
                    <span aria-hidden="true">✦</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* 4. ABOUT SECTION */}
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
            <Reveal>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Left: Artistic Visual Composition */}
                <div className="md:col-span-5">
                  <GlowCard
                    interactive={false}
                    className="rounded-[28px] p-4 shadow-lg"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div className="relative rounded-[20px] overflow-hidden aspect-[4/3]">
                      <ResponsivePicture
                        asset={PORTFOLIO_IMAGES.aboutArtwork}
                        alt="Abstract architectural geometric art composition by Iskhak Abdul Latif"
                        sizes="(max-width: 768px) 92vw, 40vw"
                        className="w-full h-full"
                        imgStyle={{ objectFit: 'cover', objectPosition: '50% 50%' }}
                      />
                    </div>

                    <div
                      className="mt-4 p-4 rounded-2xl theme-surface"
                      style={{
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <p
                        className="type-label uppercase"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Design Philosophy
                      </p>
                      <p className="type-h4 mt-1.5">
                        "Form follows feeling. Rigor creates longevity."
                      </p>
                    </div>

                    <div
                      className="mt-3 px-2 py-1 flex items-center justify-between type-caption"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>Independent Creative Practice</span>
                      <span className="font-semibold">EST. 2018</span>
                    </div>
                  </GlowCard>
                </div>

                {/* Right: Narrative & Editable Statistics */}
                <div className="md:col-span-7 flex flex-col justify-center">
                  <div
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full type-label uppercase tracking-[0.12em] mb-4 w-fit theme-surface"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <span>About the Designer</span>
                  </div>

                  <h2 className="type-h2 text-balance" style={{ color: 'var(--text-primary)' }}>
                    Design With Purpose. Create With Character.
                  </h2>

                  <p className="type-body mt-6" style={{ color: 'var(--text-secondary)' }}>
                    {DESIGNER_PROFILE.bio1}
                  </p>

                  <p className="type-body mt-4" style={{ color: 'var(--text-secondary)' }}>
                    {DESIGNER_PROFILE.bio2}
                  </p>

                  {/* Quick Stats / Fact Chips with Edge Glow */}
                  <div
                    className="mt-8 pt-8 theme-surface"
                    style={{ borderTop: '1px solid var(--border-subtle)' }}
                  >
                    <p
                      className="type-label uppercase mb-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Key Statistics (Editable Placeholders)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                      {STATS.map((stat, idx) => (
                        <GlowCard
                          key={idx}
                          interactive
                          glowSize={180}
                          className="p-5 rounded-2xl"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div
                            className="inline-block px-3 py-1 rounded-lg text-2xl sm:text-3xl font-extrabold tracking-[-0.5px] tabular-nums"
                            style={{
                              backgroundColor: 'var(--accent-bg)',
                              color: 'var(--accent-on-bg)',
                            }}
                          >
                            {stat.value}
                          </div>
                          <div
                            className="text-base font-bold leading-snug mt-3"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {stat.label}
                          </div>
                          <div
                            className="type-caption mt-1"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {stat.caption}
                          </div>
                        </GlowCard>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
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
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                <div>
                  <div
                    className="type-label uppercase tracking-[0.12em] mb-3"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Disciplines & Capabilities
                  </div>
                  <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                    Services Engineered for Impact.
                  </h2>
                </div>
                <p
                  className="type-subtitle md:max-w-md"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Every service combines conceptual depth with immaculate vector and production execution, ensuring your brand resonates on every medium.
                </p>
              </div>
            </Reveal>

            {/* 1 col mobile -> 2 cols tablet -> 3 cols desktop */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {SERVICES.map((service, index) => (
                <Reveal key={service.id} delayMs={index * 60}>
                  <GlowCard
                    interactive
                    onClick={() => setSelectedService(service)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedService(service);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect service: ${service.title}`}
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
                        className="type-body mt-3"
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
                        <span>Learn More</span>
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
                    Curated Portfolio
                  </div>
                  <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                    Selected Works
                  </h2>
                </div>
                <p
                  className="type-subtitle md:max-w-md"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  A curated selection of brand identities, packaging systems, visual guidelines, and digital artwork. All sample projects are clearly labeled placeholders.
                </p>
              </div>
            </Reveal>

            {/* Category Filter Chips (min 44px height + Edge Glow) */}
            <div
              className="flex flex-wrap items-center gap-3 pb-8 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              {categories.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <GlowButton
                    key={cat}
                    type="button"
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
                    {cat}
                  </GlowButton>
                );
              })}
            </div>

            {/* Project Gallery Grid: 1 col mobile -> 2 cols tablet & desktop */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {filteredProjects.map((project, index) => (
                <Reveal key={project.id} delayMs={index * 60}>
                  <GlowCard
                    as="article"
                    interactive
                    onClick={() => setSelectedProject(project)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedProject(project);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect project: ${project.title}`}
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
                        alt={`${project.title} — ${project.category} visual preview`}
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
                        {project.category}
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
                          className="type-body mt-3 line-clamp-2"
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
              <div className="text-center max-w-2xl mx-auto mb-12">
                <div
                  className="type-label uppercase tracking-[0.12em] mb-3"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Methodology & Execution
                </div>
                <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                  Four Steps of Precision Craft
                </h2>
                <p
                  className="type-subtitle mx-auto mt-4"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  A disciplined creative sequence balancing strategic clarity, collaborative exploration, and immaculate vector delivery.
                </p>
              </div>
            </Reveal>

            {/* 1 col mobile -> 2 cols tablet -> 4 cols desktop */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
              {PROCESS_STEPS.map((step, index) => (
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
                          className="text-3xl font-extrabold tracking-[-1px] tabular-nums"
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
                        className="type-body mt-3"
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
            <Reveal>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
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
                      Initiate a Collaboration
                    </div>

                    <h2 className="type-h2" style={{ color: 'var(--text-primary)' }}>
                      Have a Project in Mind?
                    </h2>

                    <p
                      className="type-subtitle mt-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      I collaborate with a select roster of clients each quarter. Whether you require a brand identity, packaging system, or visual direction, let's start a conversation.
                    </p>

                    <div className="mt-8 space-y-4">
                      {/* WhatsApp Direct */}
                      <GlowAnchor
                        href={DESIGNER_PROFILE.whatsappUrl}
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
                            <MessageCircle className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="type-label uppercase opacity-80">
                              WhatsApp Direct
                            </div>
                            <div className="type-h4 truncate">
                              {DESIGNER_PROFILE.whatsappNumber}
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
                              Direct Email
                            </div>
                            <a
                              href={`mailto:${DESIGNER_PROFILE.email}`}
                              className="type-h4 block truncate interactive-hover hover:underline"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {DESIGNER_PROFILE.email}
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
                          aria-label="Copy email address"
                          title="Copy email to clipboard"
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
                        Portfolio & Social Networks
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {[
                          { label: 'Behance', url: DESIGNER_PROFILE.socials.behance },
                          { label: 'Instagram', url: DESIGNER_PROFILE.socials.instagram },
                          { label: 'Fiverr', url: DESIGNER_PROFILE.socials.fiverr },
                          { label: 'LinkedIn', url: DESIGNER_PROFILE.socials.linkedin },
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
                        Inquiry Transmitted
                      </h3>
                      <p
                        className="type-body mt-3 max-w-md"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Thank you,{' '}
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formState.name}
                        </span>
                        . Your brief for{' '}
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {formState.serviceType}
                        </span>{' '}
                        has been logged.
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
                          Want an instant reply? Send your pre-filled brief directly via WhatsApp:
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
                          <MessageCircle className="w-4 h-4" />
                          <span>Open Pre-filled WhatsApp Chat</span>
                        </GlowAnchor>
                      </div>

                      <GlowButton
                        type="button"
                        onClick={() => {
                          setFormSubmitted(false);
                          setFormState({
                            name: '',
                            email: '',
                            serviceType: 'Brand Identity Design',
                            budget: '$5,000 - $10,000',
                            message: '',
                          });
                        }}
                        className="mt-6 min-h-[44px] px-4 rounded-xl type-button"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Send another inquiry
                      </GlowButton>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
                      <div>
                        <h3 className="type-h3" style={{ color: 'var(--text-primary)' }}>
                          Project Inquiry Form
                        </h3>
                        <p
                          className="type-caption mt-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Fill out your project details below or message directly via WhatsApp.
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
                            Your Name *
                          </label>
                          <input
                            type="text"
                            id="name"
                            name="name"
                            value={formState.name}
                            onChange={(e) =>
                              setFormState({ ...formState, name: e.target.value })
                            }
                            placeholder="Johnathan Doe"
                            className="w-full px-4 min-h-[48px] rounded-xl text-[0.9375rem] sm:text-base font-normal interactive-hover"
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
                              <span>{formErrors.name}</span>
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
                            Email Address *
                          </label>
                          <input
                            type="email"
                            id="email"
                            name="email"
                            value={formState.email}
                            onChange={(e) =>
                              setFormState({ ...formState, email: e.target.value })
                            }
                            placeholder="john@company.com"
                            className="w-full px-4 min-h-[48px] rounded-xl text-[0.9375rem] sm:text-base font-normal interactive-hover"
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
                              <span>{formErrors.email}</span>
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
                            Service Discipline
                          </label>
                          <select
                            id="serviceType"
                            name="serviceType"
                            value={formState.serviceType}
                            onChange={(e) =>
                              setFormState({ ...formState, serviceType: e.target.value })
                            }
                            className="w-full px-4 min-h-[48px] rounded-xl text-[0.9375rem] sm:text-base font-normal interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <option>Brand Identity Design</option>
                            <option>Logo & Visual Systems</option>
                            <option>Packaging Design</option>
                            <option>Social Media Design</option>
                            <option>Digital Illustration & Pixel Art</option>
                            <option>Creative Direction</option>
                          </select>
                        </div>

                        {/* Budget Tier */}
                        <div>
                          <label
                            htmlFor="budget"
                            className="block type-label uppercase mb-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Estimated Budget
                          </label>
                          <select
                            id="budget"
                            name="budget"
                            value={formState.budget}
                            onChange={(e) =>
                              setFormState({ ...formState, budget: e.target.value })
                            }
                            className="w-full px-4 min-h-[48px] rounded-xl text-[0.9375rem] sm:text-base font-normal interactive-hover"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <option>$3,000 - $5,000</option>
                            <option>$5,000 - $10,000</option>
                            <option>$10,000 - $20,000</option>
                            <option>$20,000+</option>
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
                          Project Details & Timeline *
                        </label>
                        <textarea
                          id="message"
                          name="message"
                          rows={4}
                          value={formState.message}
                          onChange={(e) =>
                            setFormState({ ...formState, message: e.target.value })
                          }
                          placeholder="Tell me about your brand, current challenges, target audience, and expected launch date..."
                          className="w-full p-4 rounded-xl text-[0.9375rem] sm:text-base font-normal interactive-hover"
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
                            <span>{formErrors.message}</span>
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
                        <span>Submit Inquiry</span>
                        <Send className="w-4 h-4" />
                      </GlowButton>
                    </form>
                  )}
                </GlowCard>
              </div>
            </Reveal>
          </div>
        </section>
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
                href="#hero"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('hero');
                }}
                className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-[-0.5px] min-h-[44px] interactive-hover interactive-press"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>{DESIGNER_PROFILE.wordmark.replace('.', '')}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-bg)' }}
                />
              </a>
              <p className="type-caption mt-2 max-w-sm">
                Independent Graphic Designer & Visual Artist crafting distinct brand identities that endure.
              </p>
            </div>

            <nav aria-label="Footer Links" className="flex flex-wrap items-center gap-4 sm:gap-5">
              {NAV_ITEMS.map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  className={`nav-link ${activeSection === nav.id ? 'is-active' : ''}`}
                >
                  {nav.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 type-caption">
            <p>
              &copy; {new Date().getFullYear()}{' '}
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {DESIGNER_PROFILE.name}
              </span>
              . All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <span>{DESIGNER_PROFILE.location}</span>
              <span aria-hidden="true">·</span>
              <GlowButton
                type="button"
                onClick={() => scrollToSection('hero')}
                className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl type-button"
                style={{
                  color: 'var(--accent-text)',
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span>Back to Top</span>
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
            if (e.target === e.currentTarget) setSelectedProject(null);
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
              className="px-6 py-4 sm:px-8 flex items-center justify-between gap-4 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div>
                <span
                  className="type-label uppercase tabular-nums"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {selectedProject.category} · {selectedProject.year}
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
                onClick={() => setSelectedProject(null)}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label="Close project dialog"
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
                  alt={selectedProject.title}
                  sizes="(max-width: 768px) 92vw, 800px"
                  className="w-full h-full"
                  imgStyle={{ objectFit: 'cover', objectPosition: '50% 50%' }}
                />
              </div>

              <div>
                <h4
                  className="type-h4 mb-2"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Project Overview & Concept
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
                  className="type-h4 mb-3"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Scope & Deliverables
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
                      <span className="truncate">{deliv}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4
                  className="type-h4 mb-3"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Palette System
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
              className="px-6 py-4 sm:px-8 flex items-center justify-between gap-4 theme-surface"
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
                  setSelectedProject(null);
                  scrollToSection('contact');
                }}
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl type-button"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-on-bg)',
                }}
              >
                <span>Request Similar Project</span>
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
            if (e.target === e.currentTarget) setSelectedService(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 backdrop-blur-md"
          style={{ backgroundColor: 'var(--backdrop-scrim)' }}
        >
          <div
            className="rounded-[28px] w-full max-w-xl shadow-2xl overflow-hidden theme-surface"
            style={{
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <div
              className="px-6 py-4 flex items-center justify-between gap-4 theme-surface"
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
                    Discipline {selectedService.number}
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
                onClick={() => setSelectedService(null)}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label="Close service dialog"
              >
                <X className="w-5 h-5" />
              </GlowButton>
            </div>

            <div className="p-6 space-y-6">
              <p className="type-body" style={{ color: 'var(--text-secondary)' }}>
                {selectedService.description}
              </p>

              <div>
                <h4
                  className="type-h4 mb-3"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Included In This Engagement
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
                <span style={{ color: 'var(--text-secondary)' }}>Estimated Timeline</span>
                <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
                  {selectedService.timeline}
                </span>
              </div>
            </div>

            <div
              className="px-6 py-4 flex items-center justify-between gap-4 theme-surface"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <GlowButton
                type="button"
                onClick={() => setSelectedService(null)}
                className="min-h-[44px] px-4 rounded-xl type-button"
                style={{ color: 'var(--text-secondary)' }}
              >
                Close
              </GlowButton>
              <GlowButton
                type="button"
                onClick={() => {
                  const serviceName = selectedService.title;
                  setSelectedService(null);
                  setFormState((prev) => ({ ...prev, serviceType: serviceName }));
                  scrollToSection('contact');
                }}
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl type-button"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-on-bg)',
                }}
              >
                <span>Book This Service</span>
                <ArrowRight className="w-4 h-4" />
              </GlowButton>
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURATION GUIDE MODAL */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuideModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 backdrop-blur-md"
          style={{ backgroundColor: 'var(--backdrop-scrim)' }}
        >
          <div
            className="rounded-[28px] w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden theme-surface"
            style={{
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <div
              className="px-6 py-4 flex items-center justify-between gap-4 theme-surface"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
                <h3
                  id="guide-modal-title"
                  className="type-h3"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Portfolio Customization Guide
                </h3>
              </div>
              <GlowButton
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label="Close guide dialog"
              >
                <X className="w-5 h-5" />
              </GlowButton>
            </div>

            <div
              className="p-6 sm:p-8 overflow-y-auto space-y-6 type-body"
              style={{ color: 'var(--text-secondary)' }}
            >
              <div
                className="p-4 rounded-2xl theme-surface"
                style={{
                  backgroundColor: 'var(--bg-section-alt)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <p
                  className="type-label uppercase mb-1"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Centralized Configuration File
                </p>
                <p className="type-caption" style={{ color: 'var(--text-primary)' }}>
                  All personal details, headshot assets, WhatsApp links, and projects are managed in{' '}
                  <code style={{ color: 'var(--accent-text)' }}>/src/portfolioData.ts</code>.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <h4
                    className="type-h4 mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    1. Portrait & Image Paths
                  </h4>
                  <p className="type-caption">
                    Modify <code style={{ color: 'var(--accent-text)' }}>PORTFOLIO_IMAGES.portrait</code>{' '}
                    in <code style={{ color: 'var(--text-primary)' }}>src/portfolioData.ts</code> to point to your own headshot or update{' '}
                    <code style={{ color: 'var(--text-primary)' }}>portraitAsset</code> WebP/AVIF variants.
                  </p>
                </div>

                <div>
                  <h4
                    className="type-h4 mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    2. Name, Wordmark & Bio
                  </h4>
                  <p className="type-caption">
                    Update <code style={{ color: 'var(--accent-text)' }}>DESIGNER_PROFILE</code> fields:{' '}
                    <code style={{ color: 'var(--text-primary)' }}>name</code>,{' '}
                    <code style={{ color: 'var(--text-primary)' }}>wordmark</code>,{' '}
                    <code style={{ color: 'var(--text-primary)' }}>role</code>, and bio paragraphs.
                  </p>
                </div>

                <div>
                  <h4
                    className="type-h4 mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    3. WhatsApp, Email & Socials
                  </h4>
                  <p className="type-caption">
                    Update <code style={{ color: 'var(--accent-text)' }}>whatsappNumber</code>,{' '}
                    <code style={{ color: 'var(--accent-text)' }}>whatsappUrl</code>,{' '}
                    <code style={{ color: 'var(--accent-text)' }}>email</code>, and social URLs.
                  </p>
                </div>

                <div>
                  <h4
                    className="type-h4 mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    4. Typography & Dual-Theme Tokens
                  </h4>
                  <p className="type-caption">
                    All <code style={{ color: 'var(--accent-text)' }}>Plus Jakarta Sans</code> typography tokens, palette tokens (<code style={{ color: 'var(--accent-text)' }}>#62e4a4</code>,{' '}
                    <code style={{ color: 'var(--text-primary)' }}>#23363a</code>,{' '}
                    <code style={{ color: 'var(--text-primary)' }}>#f2f2f2</code>), and Light/Dark semantic variables are defined in{' '}
                    <code style={{ color: 'var(--text-primary)' }}>src/index.css</code> under{' '}
                    <code style={{ color: 'var(--accent-text)' }}>:root</code> and{' '}
                    <code style={{ color: 'var(--accent-text)' }}>.dark</code>.
                  </p>
                </div>
              </div>
            </div>

            <div
              className="px-6 py-4 flex items-center justify-between type-caption theme-surface"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Static Frontend · Dual Theme & Accessible
              </span>
              <GlowButton
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-5 min-h-[44px] rounded-xl type-button"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-on-bg)',
                }}
              >
                Got It
              </GlowButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
