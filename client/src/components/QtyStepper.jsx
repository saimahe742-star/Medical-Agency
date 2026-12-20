import { Minus, Plus } from 'lucide-react';
import { cx } from '../lib/format';

/** Hairline quantity stepper. Minus at the lower bound is disabled; removal is a separate action. */
export default function QtyStepper({ value, min = 1, max, onChange, label = 'Quantity', size = 'md', className }) {
  const upper = Math.max(min, Number.isFinite(max) ? max : value);
  const h = size === 'sm' ? 'h-8' : 'h-10';
  const btn = size === 'sm' ? 'w-8' : 'w-9';

  return (
    <div
      className={cx('inline-flex items-stretch rounded-[3px] border border-line-strong bg-bg', h, className)}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        className={cx('flex items-center justify-center text-ink-2 transition-colors duration-150 hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35', btn)}
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <Minus size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <span
        className={cx(
          'tnum flex min-w-[2.25rem] items-center justify-center border-x border-line px-2 text-sm font-medium text-ink',
          size === 'sm' ? 'text-[13px]' : ''
        )}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= upper}
        className={cx('flex items-center justify-center text-ink-2 transition-colors duration-150 hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35', btn)}
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
