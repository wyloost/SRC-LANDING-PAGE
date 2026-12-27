import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GlowButton, GlowCard } from './GlowCard';
import type { ProcessStep, Service } from '../portfolioData';

interface ServicesSelectorProps {
  services: Service[];
  processSteps: ProcessStep[];
  getServiceIcon: (id: string) => React.ReactNode;
  onInquireService: (serviceId: string) => void;
}

export const ServicesSelector: React.FC<ServicesSelectorProps> = ({
  services,
  processSteps,
  getServiceIcon,
  onInquireService,
}) => {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState<string>(services[0]?.id ?? '');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [swapKey, setSwapKey] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mediumCardRef = useRef<HTMLDivElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const shouldRestoreFocusRef = useRef<boolean>(false);

  const activeIndex = Math.max(
    0,
    services.findIndex((s) => s.id === activeId)
  );
  const activeService = services[activeIndex] ?? services[0];
  const remainingServices = services.filter((s) => s.id !== activeService?.id);

  useEffect(() => {
    if (isExpanded) {
      backButtonRef.current?.focus({ preventScroll: true });
    } else if (shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      const trigger = mediumCardRef.current?.querySelector<HTMLElement>('[role="button"]');
      trigger?.focus({ preventScroll: true });
    }
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        shouldRestoreFocusRef.current = true;
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  if (!activeService) return null;

  const ensureSelectorVisible = () => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth >= 1024) return;
    const el = containerRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top < 92) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectService = (serviceId: string) => {
    if (serviceId === activeService.id) return;
    setActiveId(serviceId);
    setSwapKey((prev) => prev + 1);
    ensureSelectorVisible();
  };

  const handleExpand = () => {
    setIsExpanded(true);
    ensureSelectorVisible();
  };

  const handleCollapse = () => {
    shouldRestoreFocusRef.current = true;
    setIsExpanded(false);
  };

  const handleStepService = (direction: -1 | 1) => {
    const nextIndex = (activeIndex + direction + services.length) % services.length;
    setActiveId(services[nextIndex].id);
    setSwapKey((prev) => prev + 1);
  };

  if (isExpanded) {
    return (
      <div ref={containerRef} className="scroll-mt-24">
        <div
          key={`expanded-${activeService.id}-${swapKey}`}
          className="services-expand-enter rounded-[24px] overflow-hidden theme-surface"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--accent-border)',
          }}
        >
          {/* Top Bar: Back / Collapse + Quick Prev/Next Switcher */}
          <div
            className="px-5 py-3.5 sm:px-7 sm:py-4 flex flex-wrap items-center justify-between gap-3 theme-surface"
            style={{
              backgroundColor: 'var(--bg-section-alt)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <button
              ref={backButtonRef}
              type="button"
              onClick={handleCollapse}
              className="interactive-hover interactive-press inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl type-button cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>{t('services.backToList')}</span>
            </button>

            <div className="flex items-center gap-2">
              <span
                className="type-label tabular-nums px-2.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeService.number} / {String(services.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => handleStepService(-1)}
                aria-label={t('services.prevService')}
                className="interactive-hover interactive-press inline-flex items-center justify-center w-11 h-11 rounded-xl cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepService(1)}
                aria-label={t('services.nextService')}
                className="interactive-hover interactive-press inline-flex items-center justify-center w-11 h-11 rounded-xl cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Expanded Full-Width Body */}
          <div className="p-5 sm:p-7 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            {/* Left Column: Complete Description + Features & Deliverables */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-6 min-w-0">
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-section-alt)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {getServiceIcon(activeService.id)}
                  </div>
                  <div className="min-w-0">
                    <div
                      className="type-label uppercase tracking-[0.12em] tabular-nums mb-1"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {t('services.modalDiscipline', { number: activeService.number })}
                    </div>
                    <h3
                      className="type-h3"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {activeService.title}
                    </h3>
                  </div>
                </div>

                <p
                  className="type-body"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activeService.description}
                </p>

                <div
                  className="pt-5 theme-surface"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div
                    className="type-label uppercase tracking-[0.1em] mb-3.5"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {t('services.deliverablesTitle')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeService.deliverables.map((item, idx) => (
                      <div
                        key={idx}
                        className="px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 type-caption theme-surface"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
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
              </div>

              {/* Timeline + Project Inquiry CTA */}
              <div
                className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 theme-surface"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <Clock className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  </div>
                  <div>
                    <div
                      className="type-caption"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t('services.modalTimeline')}
                    </div>
                    <div
                      className="type-button font-bold"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {activeService.timeline}
                    </div>
                  </div>
                </div>

                <GlowButton
                  type="button"
                  onClick={() => onInquireService(activeService.id)}
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl type-button whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-on-bg)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <span>{t('services.modalBook')}</span>
                  <ArrowRight className="w-4 h-4" />
                </GlowButton>
              </div>
            </div>

            {/* Right Column: Compact 4-Step Workflow */}
            <div
              className="lg:col-span-5 rounded-2xl p-5 flex flex-col justify-between gap-4 theme-surface"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div
                  className="type-label uppercase tracking-[0.1em] mb-4"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('services.workflowTitle')}
                </div>

                <div className="space-y-3">
                  {processSteps.map((step) => (
                    <div
                      key={step.step}
                      className="flex items-start gap-3 pb-3 last:pb-0 last:border-b-0"
                      style={{ borderBottom: '1px solid var(--border-subtle)' }}
                    >
                      <span
                        className="type-label font-extrabold tabular-nums w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--accent-text)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        {step.step}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="type-caption font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {step.name}
                          </span>
                          <span
                            className="type-label shrink-0"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {step.duration}
                          </span>
                        </div>
                        <p
                          className="type-caption mt-0.5 line-clamp-2"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {step.summary}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch"
    >
      {/* Left: Selected Service Medium Preview Card (click to expand full-width) */}
      <div ref={mediumCardRef} className="lg:col-span-7 flex flex-col">
        <GlowCard
          key={`medium-${activeService.id}-${swapKey}`}
          interactive
          role="button"
          tabIndex={0}
          aria-expanded={false}
          aria-label={t('services.expandAria', { title: activeService.title })}
          onClick={handleExpand}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleExpand();
            }
          }}
          className="services-panel-enter group h-full p-5 sm:p-6 lg:p-7 rounded-[24px] flex flex-col justify-between gap-5 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <div className="space-y-5">
            {/* Top Row: Icon + Discipline + Active Indicator */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 theme-surface"
                  style={{
                    backgroundColor: 'var(--bg-section-alt)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {getServiceIcon(activeService.id)}
                </div>
                <span
                  className="type-label uppercase tracking-[0.12em] tabular-nums"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {t('services.modalDiscipline', { number: activeService.number })}
                </span>
              </div>

              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full type-label uppercase tracking-[0.08em] shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-text)' }}
                />
                <span>{t('services.selectedBadge')}</span>
              </span>
            </div>

            {/* Title & Description */}
            <div>
              <h3
                className="type-h3"
                style={{ color: 'var(--text-primary)' }}
              >
                {activeService.title}
              </h3>
              <p
                className="type-body mt-3"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeService.description}
              </p>
            </div>

            {/* Deliverables Preview (2x2 compact grid) */}
            <div
              className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 theme-surface"
              style={{ borderTop: '1px solid var(--border-subtle)' }}
            >
              {activeService.deliverables.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 type-caption min-w-0"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Check
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--accent-text)' }}
                  />
                  <span className="break-words leading-snug">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Bar: Timeline + Expand Hint */}
          <div
            className="pt-4 flex flex-wrap items-center justify-between gap-3 theme-surface"
            style={{ borderTop: '1px solid var(--border-subtle)' }}
          >
            <span
              className="inline-flex items-center gap-2 type-caption font-semibold px-3 py-1.5 rounded-lg"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                color: 'var(--text-secondary)',
              }}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>{activeService.timeline}</span>
            </span>

            <span
              className="inline-flex items-center gap-2 min-h-[44px] px-1 type-button transition-transform duration-200 group-hover:translate-x-0.5"
              style={{ color: 'var(--accent-text)' }}
            >
              <span>{t('services.expandCta')}</span>
              <Maximize2 className="w-4 h-4 shrink-0" />
            </span>
          </div>
        </GlowCard>
      </div>

      {/* Right: Vertically Stacked Compact Selectable Cards (2-col balanced grid on tablet) */}
      <div
        role="group"
        aria-label={t('services.heading')}
        className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col lg:justify-between gap-2.5"
      >
        {remainingServices.map((service, idx) => {
          const isLastOdd = remainingServices.length % 2 === 1 && idx === remainingServices.length - 1;
          return (
          <GlowCard
            key={service.id}
            interactive
            role="button"
            tabIndex={0}
            aria-label={t('services.selectAria', { title: service.title })}
            onClick={() => handleSelectService(service.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSelectService(service.id);
              }
            }}
            className={`group lg:flex-1 min-h-[64px] px-3.5 sm:px-4 py-3 rounded-[18px] flex items-center justify-between gap-2.5 sm:gap-3 cursor-pointer ${
              isLastOdd ? 'sm:col-span-2 lg:col-span-1' : ''
            }`.trim()}
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--bg-section-alt)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {getServiceIcon(service.id)}
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span
                    className="type-label font-extrabold tabular-nums shrink-0"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {service.number}
                  </span>
                  <span
                    className="type-button font-semibold line-clamp-2 sm:truncate leading-snug"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {service.title}
                  </span>
                </div>
                <span
                  className="type-caption block truncate mt-0.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {service.timeline}
                </span>
              </div>
            </div>

            <ChevronRight
              aria-hidden="true"
              className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
              style={{ color: 'var(--accent-text)' }}
            />
          </GlowCard>
          );
        })}
      </div>
    </div>
  );
};
