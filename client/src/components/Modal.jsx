import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cx } from '../lib/format';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

/**
 * Accessible dialog: closes on Escape or backdrop click, locks page scroll,
 * moves focus to the panel on open and restores it on close.
 */
export default function Modal({ open, onClose, title, description, children, size = 'md', footer }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') previouslyFocused.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div
        className="fixed inset-0"
        style={{ backgroundColor: 'var(--backdrop)' }}
        onClick={() => closeRef.current?.()}
        aria-hidden="true"
      />
      <div className="relative flex min-h-full items-start justify-center p-4 sm:p-8">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          tabIndex={-1}
          className={cx('relative w-full rounded-[4px] border border-line bg-bg focus:outline-none', SIZES[size] || SIZES.md)}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 id="modal-title" className="text-[18px] font-semibold leading-snug tracking-[-0.015em] text-ink">
                {title}
              </h2>
              {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{description}</p>}
            </div>
            <button
              type="button"
              onClick={() => closeRef.current?.()}
              className="btn btn-quiet -mr-2 h-9 w-9 shrink-0 px-0"
              aria-label="Close dialog"
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <div className="px-5 py-5 sm:px-6">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-line px-5 py-4 sm:px-6">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
