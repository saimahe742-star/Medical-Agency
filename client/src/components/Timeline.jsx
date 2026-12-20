import { cx, formatDateTime, pad2, ROLE_LABEL, STATUS_FLOW } from '../lib/format';

/**
 * Vertical status timeline.
 * Every timestamp and note is read from the order's recorded statusHistory;
 * steps that have not happened yet are shown as "Not recorded yet".
 */
export default function Timeline({ history = [], status, compact = false }) {
  const firstEntry = {};
  history.forEach((entry) => {
    if (!firstEntry[entry.status]) firstEntry[entry.status] = entry;
  });
  const cancelledEntry = firstEntry.Cancelled || null;
  const isCancelled = status === 'Cancelled' || Boolean(cancelledEntry);

  let steps = STATUS_FLOW.map((name) => ({ name, entry: firstEntry[name] || null }));
  if (isCancelled) {
    steps = [...steps.filter((s) => s.entry), { name: 'Cancelled', entry: cancelledEntry }];
  }

  return (
    <ol className={cx('relative', compact ? 'space-y-5' : 'space-y-6')} aria-label="Order status timeline">
      {steps.map((step, index) => {
        const reached = Boolean(step.entry);
        const isLast = index === steps.length - 1;
        const isCancel = step.name === 'Cancelled';
        const isDelivered = step.name === 'Delivered' && reached;
        const dotClass = isCancel
          ? 'border-danger bg-danger'
          : isDelivered
            ? 'border-ok bg-ok'
            : reached
              ? 'border-accent bg-accent'
              : 'border-line-strong bg-bg';
        const titleClass = isCancel ? 'text-danger' : reached ? 'text-ink' : 'text-ink-3';

        return (
          <li key={step.name} className="relative flex gap-4">
            <div className="flex w-4 shrink-0 flex-col items-center">
              <span
                className={cx('relative z-10 mt-1 h-3 w-3 rounded-full border-2', dotClass)}
                aria-hidden="true"
              />
              {!isLast && <span className="mt-1 w-px flex-1 bg-line" aria-hidden="true" />}
            </div>
            <div className={cx('min-w-0 flex-1', isLast ? 'pb-0' : compact ? 'pb-1' : 'pb-1')}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className={cx('flex items-baseline gap-2.5 text-[15px] font-medium leading-snug', titleClass)}>
                  {compact && <span className="tnum text-[12px] font-medium text-ink-3">{pad2(index + 1)}</span>}
                  {step.name}
                </p>
                {reached ? (
                  <time className="tnum text-[13px] text-ink-2" dateTime={new Date(step.entry.at).toISOString()}>
                    {formatDateTime(step.entry.at)}
                  </time>
                ) : (
                  <span className="text-[13px] text-ink-3">Not recorded yet</span>
                )}
              </div>
              {reached && step.entry.note && (
                <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{step.entry.note}</p>
              )}
              {reached && step.entry.byRole && (
                <p className="mt-1 text-[12px] text-ink-3">
                  Recorded by {ROLE_LABEL[step.entry.byRole] || step.entry.byRole}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
