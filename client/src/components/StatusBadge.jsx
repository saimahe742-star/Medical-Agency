import { cx, statusTone, TONE_BADGE } from '../lib/format';

/** Small rectangular status tag. Tone defaults to the order-status palette. */
export default function StatusBadge({ tone, status, children, className }) {
  const resolved = tone || statusTone(status);
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2 py-1 text-[12px] font-medium leading-none',
        TONE_BADGE[resolved] || TONE_BADGE.neutral,
        className
      )}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {children || status}
    </span>
  );
}
