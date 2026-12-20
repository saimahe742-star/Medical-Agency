import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { cx } from '../lib/format';

const TONE = {
  ok: { Icon: CircleCheck, text: 'text-[#5fd39a]' },
  warn: { Icon: CircleAlert, text: 'text-[#f0b45a]' },
  danger: { Icon: CircleAlert, text: 'text-[#ff8f85]' },
  info: { Icon: Info, text: 'text-[#a9b3c1]' },
};

/** Global cart / status notification slip. Sits on ink in both themes. */
export default function CartNotice() {
  const { notice, dismissNotice } = useCart();
  if (!notice) return null;
  const { Icon, text } = TONE[notice.tone] || TONE.info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 left-4 right-4 z-[60] sm:left-auto sm:right-6 sm:w-[380px]"
    >
      <div className="flex items-start gap-3 rounded-[4px] border border-line-strong bg-nav-bg px-4 py-3.5 text-[14px] leading-snug text-nav-ink">
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" className={cx('mt-0.5 shrink-0', text)} />
        <p className="min-w-0 flex-1">{notice.message}</p>
        <button
          type="button"
          onClick={dismissNotice}
          className="-mr-1 -mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] text-nav-muted transition-colors duration-150 hover:bg-nav-line hover:text-nav-ink"
          aria-label="Dismiss notification"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
