import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GlowButton, GlowCard } from './GlowCard';

interface NotFoundPageProps {
  onGoHome: () => void;
  onExploreProjects?: () => void;
}

export function NotFoundPage({ onGoHome, onExploreProjects }: NotFoundPageProps) {
  const { t } = useTranslation();

  return (
    <section
      className="section-space min-h-[70vh] flex items-center justify-center theme-surface"
      style={{
        backgroundColor: 'var(--bg-page)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="site-container flex justify-center">
        <GlowCard
          interactive={false}
          className="w-full max-w-xl p-8 sm:p-12 rounded-[28px] text-center shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div
            className="type-code"
            style={{ color: 'var(--accent-text)' }}
          >
            <span className="text-gradient-accent">{t('errors.notFoundCode')}</span>
          </div>

          <h1
            className="type-h2 mt-4"
            style={{ color: 'var(--text-primary)' }}
          >
            {t('errors.notFoundHeading')}
          </h1>

          <p
            className="type-body mt-4 mx-auto"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('errors.notFoundDescription')}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5">
            <GlowButton
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-full type-button"
              style={{
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-on-bg)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('errors.notFoundHomeCta')}</span>
            </GlowButton>

            {onExploreProjects && (
              <GlowButton
                type="button"
                onClick={onExploreProjects}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-full type-button"
                style={{
                  backgroundColor: 'var(--bg-section-alt)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <span>{t('errors.notFoundProjectsCta')}</span>
                <ArrowRight className="w-4 h-4" />
              </GlowButton>
            )}
          </div>
        </GlowCard>
      </div>
    </section>
  );
}
