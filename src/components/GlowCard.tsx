import React, { useEffect, useRef } from 'react';

/**
 * Reusable pointer-tracking hook that mutates --mx and --my directly on the
 * DOM element inside requestAnimationFrame (zero React re-renders).
 * Tracks all non-touch pointers (mouse/pen) reliably across desktop,
 * hybrid touchscreen laptops, and embedded preview iframes.
 */
export function usePointerGlow<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const updatePointerCoords = (e: React.PointerEvent<T>, immediate = false) => {
    if (e.pointerType === 'touch') return;
    const node = ref.current;
    if (!node) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    const apply = () => {
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--mx', `${clientX - rect.left}px`);
      node.style.setProperty('--my', `${clientY - rect.top}px`);
      rafRef.current = null;
    };

    if (immediate) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      apply();
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(apply);
  };

  const handlePointerEnter = (e: React.PointerEvent<T>) => {
    updatePointerCoords(e, true);
  };

  const handlePointerMove = (e: React.PointerEvent<T>) => {
    updatePointerCoords(e, false);
  };

  return { ref, handlePointerEnter, handlePointerMove };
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
  onPointerEnter,
  onPointerMove,
  ...rest
}: GlowCardProps) {
  const { ref, handlePointerEnter, handlePointerMove } = usePointerGlow<HTMLElement>();

  const mergedStyle: React.CSSProperties = glowSize
    ? ({ ...style, '--glow-size': `${glowSize}px` } as React.CSSProperties)
    : (style ?? {});

  const interactiveClasses = interactive
    ? 'interactive-lift interactive-press'
    : '';

  const sharedProps = {
    ref: ref as React.RefObject<never>,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      handlePointerEnter(e);
      onPointerEnter?.(e);
    },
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
  onPointerEnter,
  onPointerMove,
  ...rest
}: GlowButtonProps) {
  const { ref, handlePointerEnter, handlePointerMove } = usePointerGlow<HTMLButtonElement>();

  return (
    <button
      ref={ref}
      onPointerEnter={(e) => {
        handlePointerEnter(e);
        onPointerEnter?.(e);
      }}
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
  onPointerEnter,
  onPointerMove,
  ...rest
}: GlowAnchorProps) {
  const { ref, handlePointerEnter, handlePointerMove } = usePointerGlow<HTMLAnchorElement>();

  return (
    <a
      ref={ref}
      onPointerEnter={(e) => {
        handlePointerEnter(e);
        onPointerEnter?.(e);
      }}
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
