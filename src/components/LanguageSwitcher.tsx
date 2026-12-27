import React, { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { type Locale } from '../i18n';
import { usePointerGlow } from './GlowCard';

interface LanguageSwitcherProps {
  locale: Locale;
  basePath: string;
  onSelectLocale: (nextLocale: Locale) => void;
  className?: string;
}

export function LanguageSwitcher({
  locale,
  basePath: _basePath,
  onSelectLocale,
  className = '',
}: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const { ref, handlePointerEnter, handlePointerMove } = usePointerGlow<HTMLDivElement>();
  const [spinTick, setSpinTick] = useState(0);
  const prevLocaleRef = useRef<Locale>(locale);

  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setSpinTick((tick) => tick + 1);
    }
  }, [locale]);

  const handleSelect = (target: Locale) => {
    if (target === locale) return;
    onSelectLocale(target);
  };

  const renderOption = (target: Locale, label: string, optionLabel: string) => {
    const isActive = locale === target;

    return (
      <button
        type="button"
        onClick={() => handleSelect(target)}
        aria-label={optionLabel}
        aria-pressed={isActive}
        className={`lang-pill-option whitespace-nowrap ${
          isActive ? 'is-active' : ''
        }`}
      >
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t('langSwitcher.groupLabel')}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      className={`lang-pill shrink-0 ${className}`.trim()}
    >
      <span aria-hidden="true" className="lang-pill-globe-wrap hidden sm:inline-flex lg:hidden xl:inline-flex">
        <Globe
          key={spinTick}
          className={`w-4 h-4 shrink-0 ${spinTick > 0 ? 'lang-pill-globe-spin' : ''}`}
        />
      </span>

      <div className="lang-pill-track" data-locale={locale}>
        <span aria-hidden="true" className="lang-pill-thumb" />
        {renderOption('en', t('langSwitcher.en'), t('langSwitcher.switchToEn'))}
        {renderOption('id', t('langSwitcher.id'), t('langSwitcher.switchToId'))}
      </div>
    </div>
  );
}
