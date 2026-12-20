import { ArrowRight } from 'lucide-react';
import Alert from '../../components/Alert';
import StatusBadge from '../../components/StatusBadge';
import { cx, formatDate, inr, STATUS_FLOW, TONE_BAR } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const STATUS_ROWS = [...STATUS_FLOW, 'Cancelled'];
const BAR_TONE = {
  Pending: 'warn',
  Confirmed: 'accent',
  Processing: 'accent',
  Dispatched: 'accent',
  Delivered: 'ok',
  Cancelled: 'danger',
};

function MetricCard({ label, value, note, tone = 'neutral', actionLabel, onAction }) {
  const valueTone =
    tone === 'danger' && Number(value) > 0
      ? 'text-danger'
      : tone === 'warn' && Number(value) > 0
        ? 'text-warn'
        : 'text-ink';
  return (
    <div className="flex flex-col rounded-[4px] border border-line bg-bg p-5">
      <p className="text-[13px] text-ink-2">{label}</p>
      <p className={cx('tnum mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em]', valueTone)}>{value}</p>
      <p className="mt-2.5 flex-1 text-[13px] leading-snug text-ink-3">{note}</p>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-accent-ink underline-offset-[3px] hover:underline"
        >
          {actionLabel}
          <ArrowRight {...icon} />
        </button>
      )}
    </div>
  );
}

export default function OverviewTab({ summary, loading, error, onRetry, onNavigate, onEditMedicine, user }) {
  if (loading && !summary) {
    return (
      <p className="py-10 text-sm text-ink-3" role="status">
        Loading wholesale summary…
      </p>
    );
  }

  if (error && !summary) {
    return (
      <Alert tone="danger" className="mt-2">
        {error}{' '}
        <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
          Try again
        </button>
      </Alert>
    );
  }

  if (!summary) return null;

  const isAdmin = user?.role === 'admin';
  const statusCounts = summary.ordersByStatus || {};
  const maxCount = Math.max(1, ...STATUS_ROWS.map((status) => statusCounts[status] || 0));
  const pendingOrders = statusCounts.Pending || 0;

  const cards = [
    isAdmin
      ? {
          label: 'Pending client approvals',
          value: summary.pendingClientApprovals,
          note:
            summary.pendingClientApprovals > 0
              ? 'Business applications waiting for licence verification.'
              : 'No applications are waiting for review.',
          tone: 'warn',
          actionLabel: 'Review applications',
          onAction: () => onNavigate('approvals'),
        }
      : {
          label: 'Orders to confirm',
          value: pendingOrders,
          note:
            pendingOrders > 0
              ? 'Pending orders waiting for the desk to verify stock.'
              : 'No pending orders need confirmation.',
          tone: 'warn',
          actionLabel: 'Open pending orders',
          onAction: () => onNavigate('orders'),
        },
    {
      label: 'Total orders',
      value: summary.totalOrders,
      note: `Booked value ${inr(summary.revenue)} excluding cancelled orders.`,
      actionLabel: 'Open wholesale orders',
      onAction: () => onNavigate('orders'),
    },
    {
      label: 'Catalogue medicines',
      value: summary.catalogMedicines,
      note: 'Formulations currently listed in the storefront catalogue.',
      actionLabel: 'Open medicine inventory',
      onAction: () => onNavigate('inventory'),
    },
    {
      label: 'Low stock medicines',
      value: summary.lowStockMedicines,
      note: `At or below ${summary.lowStockThreshold} packs on hand.`,
      tone: 'danger',
      actionLabel: 'Review low stock',
      onAction: () => onNavigate('inventory', { stock: 'low' }),
    },
  ];

  const recentOrders = summary.recentOrders || [];
  const lowStockList = summary.lowStockList || [];

  return (
    <div>
      {error && (
        <Alert tone="danger" className="mb-5">
          {error}{' '}
          <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <MetricCard key={card.label} {...card} />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Orders by status */}
        <section className="rounded-[4px] border border-line bg-bg lg:col-span-5" aria-label="Orders by status">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Orders by status</h2>
            <span className="tnum text-[13px] text-ink-3">{summary.totalOrders} total</span>
          </div>
          <ul className="space-y-3.5 px-5 py-5">
            {STATUS_ROWS.map((status) => {
              const count = statusCounts[status] || 0;
              return (
                <li key={status} className="grid grid-cols-[92px_1fr_2.25rem] items-center gap-3">
                  <span className="text-[13px] font-medium text-ink-2">{status}</span>
                  <span className="h-2 overflow-hidden rounded-[1px] bg-surface-2" aria-hidden="true">
                    <span
                      className={cx('block h-full rounded-[1px]', TONE_BAR[BAR_TONE[status]] || 'bg-accent')}
                      style={{ width: `${count === 0 ? 0 : Math.max(6, Math.round((count / maxCount) * 100))}%` }}
                    />
                  </span>
                  <span className="tnum text-right text-[14px] font-medium text-ink">{count}</span>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-line px-5 py-3 text-[12px] leading-relaxed text-ink-3">
            Bars are scaled to the busiest status. Cancelled orders are left out of booked value.
          </p>
        </section>

        {/* Recent orders */}
        <section className="rounded-[4px] border border-line bg-bg lg:col-span-7" aria-label="Recent wholesale orders">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Recent wholesale orders</h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-[13px] font-medium text-accent-ink underline-offset-[3px] hover:underline"
            >
              View all orders
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-8 text-sm text-ink-3">No orders have been placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="th pl-5">
                      Reference
                    </th>
                    <th scope="col" className="th">
                      Client
                    </th>
                    <th scope="col" className="th text-right">
                      Net value
                    </th>
                    <th scope="col" className="th pr-5">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => {
                    const clientName = order.client?.businessName || order.client?.name || 'Client';
                    return (
                      <tr key={order.id} className="border-b border-line last:border-b-0">
                        <td className="td pl-5 align-middle">
                          <button
                            type="button"
                            onClick={() => onNavigate('orders', { order: order.id })}
                            className="tnum whitespace-nowrap font-medium text-accent-ink underline-offset-[3px] transition-colors duration-150 hover:underline"
                            aria-label={`Open order ${order.reference}`}
                          >
                            {order.reference}
                          </button>
                          <p className="mt-0.5 whitespace-nowrap text-[12px] text-ink-3">{formatDate(order.createdAt)}</p>
                        </td>
                        <td className="td">
                          <p className="max-w-[170px] truncate text-ink" title={clientName}>
                            {clientName}
                          </p>
                        </td>
                        <td className="td tnum whitespace-nowrap text-right font-medium text-ink">{inr(order.total)}</td>
                        <td className="td whitespace-nowrap pr-5">
                          <StatusBadge status={order.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Low stock watch */}
      {lowStockList.length > 0 && (
        <section className="mt-6 rounded-[4px] border border-line bg-bg" aria-label="Low stock watch">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Low stock watch</h2>
              <p className="mt-0.5 text-[13px] text-ink-3">
                Formulations at or below {summary.lowStockThreshold} packs, lowest first.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory', { stock: 'low' })}
              className="text-[13px] font-medium text-accent-ink underline-offset-[3px] hover:underline"
            >
              Open low-stock inventory
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="th">
                    Medicine
                  </th>
                  <th scope="col" className="th">
                    Pack size
                  </th>
                  <th scope="col" className="th">
                    Batch
                  </th>
                  <th scope="col" className="th text-right">
                    Stock on hand
                  </th>
                  <th scope="col" className="th">
                    <span className="sr-only">Update stock</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lowStockList.map((med) => (
                  <tr key={med.id} className="border-b border-line last:border-b-0">
                    <td className="td">
                      <p className="font-medium text-ink">{med.brandName}</p>
                      <p className="mt-0.5 max-w-[340px] truncate text-[12px] text-ink-3" title={med.salt}>
                        {med.manufacturer}
                      </p>
                    </td>
                    <td className="td whitespace-nowrap text-[13px] text-ink-2">{med.packSize}</td>
                    <td className="td tnum whitespace-nowrap text-[13px] text-ink-2">{med.batchNumber || '—'}</td>
                    <td
                      className={cx(
                        'td tnum whitespace-nowrap text-right font-medium',
                        Number(med.stock) <= 0 ? 'text-danger' : 'text-warn'
                      )}
                    >
                      {med.stock} packs
                    </td>
                    <td className="td text-right">
                      <button
                        type="button"
                        onClick={() => onEditMedicine(med)}
                        className="btn btn-outline btn-sm"
                        aria-label={`Update stock for ${med.brandName}`}
                      >
                        Update stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
