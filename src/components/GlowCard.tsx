import React, { useEffect, useRef } from 'react';

/**
 * Reusable pointer-tracking hook that mutates --mx and --my directly on the
 * DOM element inside requestAnimationFrame (zero React re-renders).
 */
export function usePointerGlow<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const rafRef = useRef<number | null>(null);
  const canTrackRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const evaluateCapability = () => {
      const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      canTrackRef.current = finePointer && !reducedMotion;
    };

    evaluateCapability();
    const pointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    pointerMq.addEventListener?.('change', evaluateCapability);
    motionMq.addEventListener?.('change', evaluateCapability);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      pointerMq.removeEventListener?.('change', evaluateCapability);
      motionMq.removeEventListener?.('change', evaluateCapability);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<T>) => {
    if (!canTrackRef.current || e.pointerType === 'touch') return;
    const node = ref.current;
    if (!node) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--mx', `${clientX - rect.left}px`);
      node.style.setProperty('--my', `${clientY - rect.top}px`);
      rafRef.current = null;
    });
  };

  return { ref, handlePointerMove };
}

export interface GlowCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section';
  children: React.ReactNode;
  interactive?: boolean;
  glowSize?: number;
}

export function GlowCard({
  as = 'div',
  children,
  className = '',
  interactive = true,
  glowSize,
  style,
  onPointerMove,
  ...rest
}: GlowCardProps) {
  const { ref, handlePointerMove } = usePointerGlow<HTMLElement>();

  const mergedStyle: React.CSSProperties = glowSize
    ? ({ ...style, '--glow-size': `${glowSize}px` } as React.CSSProperties)
    : (style ?? {});

  const interactiveClasses = interactive
    ? 'interactive-lift interactive-press'
    : '';

  const sharedProps = {
    ref: ref as React.RefObject<never>,
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      handlePointerMove(e);
      onPointerMove?.(e);
    },
    className: `glow-card theme-surface ${interactiveClasses} ${className}`.trim(),
    style: mergedStyle,
    ...rest,
  };

  if (as === 'article') {
    return <article {...sharedProps}>{children}</article>;
  }
  if (as === 'section') {
    return <section {...sharedProps}>{children}</section>;
  }
  return <div {...sharedProps}>{children}</div>;
}

export interface GlowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export function GlowButton({
  children,
  className = '',
  onPointerMove,
  ...rest
}: GlowButtonProps) {
  const { ref, handlePointerMove } = usePointerGlow<HTMLButtonElement>();

  return (
    <button
      ref={ref}
      onPointerMove={(e) => {
        handlePointerMove(e);
        onPointerMove?.(e);
      }}
      className={`glow-control cursor-pointer ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface GlowAnchorProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  children: React.ReactNode;
}

export function GlowAnchor({
  children,
  className = '',
  onPointerMove,
  ...rest
}: GlowAnchorProps) {
  const { ref, handlePointerMove } = usePointerGlow<HTMLAnchorElement>();

  return (
    <a
      ref={ref}
      onPointerMove={(e) => {
        handlePointerMove(e);
        onPointerMove?.(e);
      }}
      className={`glow-control cursor-pointer ${className}`.trim()}
      {...rest}
    >
      {children}
    </a>
  );
}
