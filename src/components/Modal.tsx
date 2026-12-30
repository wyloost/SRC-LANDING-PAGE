import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface ModalStackEntry {
  id: string;
  onCloseRef: React.MutableRefObject<() => void>;
}

interface SavedScrollLockState {
  scrollY: number;
  docOverflow: string;
  docScrollBehavior: string;
  bodyOverflow: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyPaddingRight: string;
  stickyHeader: HTMLElement | null;
  stickyHeaderTransform: string;
}

const modalStack: ModalStackEntry[] = [];
const stackListeners = new Set<() => void>();
let backgroundRootEl: HTMLElement | null = null;
let savedScrollLock: SavedScrollLockState | null = null;

function notifyStackChange() {
  stackListeners.forEach((listener) => listener());
}

export function registerModalBackgroundRoot(el: HTMLElement | null): void {
  backgroundRootEl = el;
  if (el) {
    const hasOpenModal = modalStack.length > 0;
    el.inert = hasOpenModal;
    if (hasOpenModal) {
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.removeAttribute('aria-hidden');
    }
  }
}

function lockBackgroundAndScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (savedScrollLock) return;

  const docEl = document.documentElement;
  const body = document.body;
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const scrollbarWidth = Math.max(0, window.innerWidth - docEl.clientWidth);
  const existingBodyPaddingRight = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
  const stickyHeader = document.querySelector<HTMLElement>('[data-modal-sticky-header="true"]');

  savedScrollLock = {
    scrollY,
    docOverflow: docEl.style.overflow,
    docScrollBehavior: docEl.style.scrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyPaddingRight: body.style.paddingRight,
    stickyHeader,
    stickyHeaderTransform: stickyHeader ? stickyHeader.style.transform : '',
  };

  if (stickyHeader && scrollY > 0) {
    stickyHeader.style.transform = `translate3d(0, ${scrollY}px, 0)`;
  }

  docEl.style.overflow = 'hidden';
  body.style.overflow = 'hidden';
  body.style.position = 'fixed';
  body.style.top = `-${scrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${existingBodyPaddingRight + scrollbarWidth}px`;
  }

  if (backgroundRootEl) {
    backgroundRootEl.inert = true;
    backgroundRootEl.setAttribute('aria-hidden', 'true');
  }
}

function unlockBackgroundAndScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!savedScrollLock) return;

  const lock = savedScrollLock;
  savedScrollLock = null;

  const docEl = document.documentElement;
  const body = document.body;

  if (backgroundRootEl) {
    backgroundRootEl.inert = false;
    backgroundRootEl.removeAttribute('aria-hidden');
  }

  if (lock.stickyHeader) {
    lock.stickyHeader.style.transform = lock.stickyHeaderTransform;
  }

  docEl.style.scrollBehavior = 'auto';
  docEl.style.overflow = lock.docOverflow;
  body.style.overflow = lock.bodyOverflow;
  body.style.position = lock.bodyPosition;
  body.style.top = lock.bodyTop;
  body.style.left = lock.bodyLeft;
  body.style.right = lock.bodyRight;
  body.style.width = lock.bodyWidth;
  body.style.paddingRight = lock.bodyPaddingRight;

  window.scrollTo(0, lock.scrollY);
  docEl.style.scrollBehavior = lock.docScrollBehavior;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.closest('[inert]')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (el.offsetParent === null && style.position !== 'fixed') return false;
    return true;
  });
}

function findScrollableAncestor(target: EventTarget | null, boundary: HTMLElement | null): HTMLElement | null {
  let current = target instanceof Element ? target : null;
  while (current && current !== boundary) {
    if (current instanceof HTMLElement) {
      const style = getComputedStyle(current);
      const isScrollableY =
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        current.scrollHeight > current.clientHeight + 1;
      if (isScrollableY) {
        return current;
      }
    }
    current = current.parentElement;
  }
  return null;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleId?: string;
  ariaLabel?: string;
  variant?: 'dialog' | 'drawer';
  size?: 'sm' | 'md' | '4xl' | '5xl';
  role?: 'dialog' | 'alertdialog';
  closeOnBackdrop?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  panelClassName?: string;
  panelStyle?: React.CSSProperties;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
};

export function Modal({
  isOpen,
  onClose,
  titleId,
  ariaLabel,
  variant = 'dialog',
  size = 'md',
  role = 'dialog',
  closeOnBackdrop = true,
  header,
  footer,
  bodyClassName = 'p-5 sm:p-7',
  panelClassName = '',
  panelStyle,
  children,
}: ModalProps) {
  const modalId = useId();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  const [, setStackVersion] = useState(0);

  onCloseRef.current = onClose;

  useEffect(() => {
    const listener = () => setStackVersion((v) => v + 1);
    stackListeners.add(listener);
    return () => {
      stackListeners.delete(listener);
    };
  }, []);

  // Register/unregister in the global modal stack & manage scroll lock + inert + focus restoration
  useLayoutEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (modalStack.length === 0) {
      lockBackgroundAndScroll();
    }

    const entry: ModalStackEntry = { id: modalId, onCloseRef };
    modalStack.push(entry);
    notifyStackChange();

    // Move focus into the dialog cleanly without scrolling the viewport
    const rafId = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const autoFocusTarget = panel.querySelector<HTMLElement>('[data-autofocus="true"], [autofocus]');
      if (autoFocusTarget && !autoFocusTarget.closest('[inert]')) {
        autoFocusTarget.focus({ preventScroll: true });
        return;
      }
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0]!.focus({ preventScroll: true });
      } else {
        panel.focus({ preventScroll: true });
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);

      const idx = modalStack.findIndex((item) => item.id === modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      if (modalStack.length === 0) {
        unlockBackgroundAndScroll();
      }

      notifyStackChange();

      const returnTarget = previousFocusRef.current;
      previousFocusRef.current = null;
      if (returnTarget && returnTarget.isConnected) {
        window.requestAnimationFrame(() => {
          if (returnTarget.isConnected && !returnTarget.closest('[inert]')) {
            returnTarget.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [isOpen, modalId]);

  const stackIndex = modalStack.findIndex((item) => item.id === modalId);
  const resolvedIndex = stackIndex === -1 ? Math.max(0, modalStack.length - 1) : stackIndex;
  const isTopMost =
    isOpen &&
    modalStack.length > 0 &&
    modalStack[modalStack.length - 1]?.id === modalId;

  // Lower stacked modals become inert while another modal is on top
  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !isOpen) return;
    const shouldBeInert = !isTopMost;
    overlay.inert = shouldBeInert;
    if (shouldBeInert) {
      overlay.setAttribute('aria-hidden', 'true');
    } else {
      overlay.removeAttribute('aria-hidden');
    }
  }, [isOpen, isTopMost]);

  // Focus trap (Tab / Shift+Tab), Escape handling, and focusin containment on the topmost modal
  useEffect(() => {
    if (!isOpen || !isTopMost) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || !panel.contains(active) || active === first || active === panel) {
            e.preventDefault();
            last.focus({ preventScroll: true });
          }
        } else if (!active || !panel.contains(active) || active === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (e.target instanceof Node && !panel.contains(e.target)) {
        const focusables = getFocusableElements(panel);
        const fallback = focusables[0] || panel;
        fallback.focus({ preventScroll: true });
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
    };
  }, [isOpen, isTopMost]);

  // Touch-scroll guard: allow scrolling ONLY inside overflowing .modal-scroll-body regions
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!isOpen || !overlay) return;

    let lastTouchY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        lastTouchY = e.touches[0]!.clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) return;
      const scrollable = findScrollableAncestor(e.target, overlay);
      if (!scrollable) {
        e.preventDefault();
        return;
      }

      const currentY = e.touches[0]!.clientY;
      const deltaY = currentY - lastTouchY;
      lastTouchY = currentY;

      const atTop = scrollable.scrollTop <= 0 && deltaY > 0;
      const atBottom =
        scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 &&
        deltaY < 0;

      if (atTop || atBottom) {
        e.preventDefault();
      }
    };

    overlay.addEventListener('touchstart', handleTouchStart, { passive: true });
    overlay.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      overlay.removeEventListener('touchstart', handleTouchStart);
      overlay.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const containerAlignment =
    variant === 'drawer'
      ? 'items-start justify-center p-3 sm:p-5'
      : 'items-center justify-center p-3 sm:p-6';

  const panelBaseClasses =
    variant === 'drawer'
      ? 'rounded-[24px] w-full max-w-2xl'
      : `rounded-[28px] w-full ${SIZE_CLASSES[size]}`;

  return createPortal(
    <div
      ref={overlayRef}
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : ariaLabel}
      data-modal-overlay="true"
      onPointerDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          closeOnBackdrop &&
          isTopMost &&
          e.target === e.currentTarget &&
          pointerDownOnBackdropRef.current
        ) {
          onCloseRef.current();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      className={`modal-overlay fixed inset-0 flex ${containerAlignment}`}
      style={{ zIndex: 50 + resolvedIndex * 10 }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`${panelBaseClasses} modal-panel flex flex-col shadow-2xl overflow-hidden theme-surface outline-none ${panelClassName}`.trim()}
        style={{
          backgroundColor: 'var(--bg-page)',
          color: 'var(--text-primary)',
          border: '1px solid var(--accent-border)',
          ...panelStyle,
        }}
      >
        {header && <div className="shrink-0">{header}</div>}

        <div
          data-modal-scroll-body="true"
          className={`modal-scroll-body flex-1 min-h-0 overflow-y-auto ${bodyClassName}`.trim()}
        >
          {children}
        </div>

        {footer && <div className="shrink-0">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
