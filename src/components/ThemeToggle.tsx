import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from './ThemeProvider';
import { usePointerGlow } from './GlowCard';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const { ref, handlePointerEnter, handlePointerMove } = usePointerGlow<HTMLButtonElement>();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center w-11 h-11 rounded-full shrink-0 ${className}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
        }}
      />
    );
  }

  const isDark = resolvedTheme === 'dark';
  const label = isDark ? t('theme.switchToLight') : t('theme.switchToDark');

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      aria-label={label}
      title={label}
      className={`glow-control relative inline-flex items-center justify-center w-11 h-11 rounded-full shrink-0 cursor-pointer ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <span className="relative w-5 h-5 flex items-center justify-center">
        <Sun
          aria-hidden="true"
          className={`w-5 h-5 absolute transition-all duration-300 ${
            isDark
              ? 'opacity-100 rotate-0 scale-100'
              : 'opacity-0 -rotate-90 scale-50 pointer-events-none'
          }`}
          style={{ color: 'var(--accent-text)' }}
        />
        <Moon
          aria-hidden="true"
          className={`w-5 h-5 absolute transition-all duration-300 ${
            isDark
              ? 'opacity-0 rotate-90 scale-50 pointer-events-none'
              : 'opacity-100 rotate-0 scale-100'
          }`}
          style={{ color: 'var(--accent-text)' }}
        />
      </span>
    </button>
  );
}
