import React from 'react';
import { useTranslation } from 'react-i18next';
import { buildLocalizedPath, type Locale } from '../i18n';

interface LanguageSwitcherProps {
  locale: Locale;
  basePath: string;
  onSelectLocale: (nextLocale: Locale) => void;
  className?: string;
}

export function LanguageSwitcher({
  locale,
  basePath,
  onSelectLocale,
  className = '',
}: LanguageSwitcherProps) {
  const { t } = useTranslation();

  const search = typeof window !== 'undefined' ? window.location.search : '';
  const hash = typeof window !== 'undefined' ? window.location.hash : '';

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, target: Locale) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (target === locale) return;
    onSelectLocale(target);
  };

  const renderItem = (target: Locale, label: string, ariaLabel: string) => {
    const isActive = locale === target;
    const href = buildLocalizedPath(target, basePath, search, hash);

    return (
      <a
        href={href}
        onClick={(e) => handleClick(e, target)}
        aria-label={ariaLabel}
        aria-current={isActive ? 'true' : undefined}
        className="interactive-hover inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-lg type-button text-xs sm:text-sm font-bold tracking-[0.04em] whitespace-nowrap"
        style={
          isActive
            ? {
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-on-bg)',
              }
            : {
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
              }
        }
      >
        {label}
      </a>
    );
  };

  return (
    <div
      role="group"
      aria-label={t('langSwitcher.groupLabel')}
      className={`inline-flex items-center rounded-xl p-0.5 shrink-0 theme-surface ${className}`.trim()}
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      {renderItem('en', t('langSwitcher.en'), t('langSwitcher.switchToEn'))}
      <span
        aria-hidden="true"
        className="text-xs select-none opacity-40"
        style={{ color: 'var(--text-secondary)' }}
      >
        |
      </span>
      {renderItem('id', t('langSwitcher.id'), t('langSwitcher.switchToId'))}
    </div>
  );
}
