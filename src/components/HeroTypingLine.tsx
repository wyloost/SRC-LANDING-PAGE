import { useEffect, useState } from 'react';

interface HeroTypingLineProps {
  prefix: string;
  roles: string[];
}

export function HeroTypingLine({ prefix, roles }: HeroTypingLineProps) {
  const safeRoles = roles.length > 0 ? roles : ['Brand Identity'];
  const [roleIndex, setRoleIndex] = useState(0);
  const [displayText, setDisplayText] = useState(safeRoles[0]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const rolesKey = safeRoles.join('\u0000');

  useEffect(() => {
    const activeRoles = rolesKey.split('\u0000');
    if (reducedMotion) {
      setDisplayText(activeRoles[0]);
      setIsDeleting(false);
      setRoleIndex(0);
      return;
    }

    const currentRole = activeRoles[roleIndex % activeRoles.length];

    let timeoutId: number;
    if (!isDeleting && displayText === currentRole) {
      timeoutId = window.setTimeout(() => setIsDeleting(true), 1700);
    } else if (isDeleting && displayText.length === 0) {
      timeoutId = window.setTimeout(() => {
        setIsDeleting(false);
        setRoleIndex((prev) => (prev + 1) % activeRoles.length);
      }, 320);
    } else {
      const nextLength = isDeleting ? displayText.length - 1 : displayText.length + 1;
      const delay = isDeleting ? 42 : 78;
      timeoutId = window.setTimeout(() => {
        setDisplayText(currentRole.slice(0, nextLength));
      }, delay);
    }

    return () => window.clearTimeout(timeoutId);
  }, [displayText, isDeleting, roleIndex, reducedMotion, rolesKey]);

  return (
    <div
      className="flex flex-wrap items-center gap-x-2 gap-y-1 min-h-[30px] type-subtitle font-semibold"
      style={{ color: 'var(--text-secondary)' }}
    >
      <span>{prefix}</span>
      <span
        className="inline-flex items-center font-bold"
        style={{ color: 'var(--accent-text)' }}
      >
        <span>{displayText}</span>
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className="hero-typing-cursor ml-0.5 inline-block w-[2px] h-[1.1em] rounded-full"
            style={{ backgroundColor: 'var(--accent-text)' }}
          />
        )}
      </span>
    </div>
  );
}
