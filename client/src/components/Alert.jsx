import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { cx } from '../lib/format';

const TONES = {
  danger: { box: 'border-danger bg-danger-soft text-danger', Icon: CircleAlert },
  ok: { box: 'border-ok bg-ok-soft text-ok', Icon: CircleCheck },
  warn: { box: 'border-warn bg-warn-soft text-warn', Icon: CircleAlert },
  info: { box: 'border-accent bg-accent-soft text-accent-ink', Icon: Info },
};

/** Inline message block used for form errors, confirmations and empty notices. */
export default function Alert({ tone = 'danger', children, className, role }) {
  const { box, Icon } = TONES[tone] || TONES.info;
  return (
    <div
      role={role || (tone === 'danger' ? 'alert' : 'status')}
      className={cx('flex items-start gap-2.5 rounded-[3px] border-l-2 px-3.5 py-3 text-[13px] leading-relaxed', box, className)}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
