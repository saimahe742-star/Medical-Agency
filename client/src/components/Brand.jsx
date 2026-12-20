import { Link } from 'react-router-dom';
import { cx } from '../lib/format';

/** The agency mark: a capsule on a Yves Klein blue tile. */
export function BrandMark({ className }) {
  return (
    <span
      className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-accent text-accent-fg', className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <g transform="rotate(-40 12 12)">
          <rect x="2.5" y="8" width="19" height="8" rx="4" />
          <path d="M12 8v8" />
        </g>
      </svg>
    </span>
  );
}

/** Wordmark + link home. `inverted` is for use on ink surfaces. */
export default function Brand({ inverted = false, className }) {
  return (
    <Link
      to="/"
      className={cx('flex shrink-0 items-center gap-2.5', className)}
      aria-label="Sakthimurugan Medical Agency — home"
    >
      <BrandMark />
      <span className="flex flex-col">
        <span
          className={cx(
            'text-[15px] font-semibold leading-none tracking-[-0.01em]',
            inverted ? 'text-nav-ink' : 'text-ink'
          )}
        >
          SAKTHIMURUGAN
        </span>
        <span
          className={cx(
            'mt-1 hidden text-[11.5px] font-medium leading-none min-[420px]:block',
            inverted ? 'text-nav-muted' : 'text-ink-3'
          )}
        >
          Medical Agency · Erode
        </span>
      </span>
    </Link>
  );
}
