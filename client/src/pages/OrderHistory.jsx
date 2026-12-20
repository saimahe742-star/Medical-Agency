import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiError, cx, formatDateTime, inr, STATUS_FLOW } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };
const FILTERS = ['All', ...STATUS_FLOW, 'Cancelled'];

function itemsSummary(order) {
  return order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ');
}

export default function OrderHistory() {
  const { user } = useAuth();
  const { notify } = useCart();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState('All');
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/orders/my')
      .then(({ data }) => {
        if (active) setOrders(data.orders || []);
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'Your orders could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const counts = useMemo(() => {
    const map = { All: orders.length };
    FILTERS.slice(1).forEach((status) => {
      map[status] = orders.filter((order) => order.status === status).length;
    });
    return map;
  }, [orders]);

  const visible = filter === 'All' ? orders : orders.filter((order) => order.status === filter);

  const cancelOrder = async (order) => {
    setBusyId(order.id);
    setActionError(null);
    try {
      const { data } = await api.patch(`/orders/${order.id}/cancel`, {});
      setOrders((current) => current.map((item) => (item.id === order.id ? data.order : item)));
      setConfirmId(null);
      notify(`Order ${order.reference} cancelled.`, 'ok');
    } catch (err) {
      setActionError({ id: order.id, message: apiError(err, 'The order could not be cancelled.').message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container-x py-10 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-[13px] font-medium text-ink-2">Business account</p>
          <h1 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
            Order history
          </h1>
          <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-ink-2">
            Every wholesale order placed from {user?.businessName || 'your account'}, with its GST invoice and live
            dispatch status.
          </p>
        </div>
        <Link to="/catalog" className="btn btn-outline">
          New order
          <ArrowRight {...icon} />
        </Link>
      </div>

      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-line" role="tablist" aria-label="Filter orders by status">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={filter === name}
            onClick={() => {
              setFilter(name);
              setConfirmId(null);
            }}
            className={cx(
              'inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-[14px] font-medium transition-colors duration-150',
              filter === name ? 'border-accent text-ink' : 'border-transparent text-ink-3 hover:text-ink'
            )}
          >
            {name}
            <span className="tnum text-[12px] font-normal text-ink-3">{counts[name] ?? 0}</span>
          </button>
        ))}
      </div>

      {loading && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading your orders…
        </p>
      )}

      {!loading && error && (
        <Alert tone="danger" className="mt-8">
          {error}{' '}
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="font-medium underline underline-offset-2"
          >
            Try again
          </button>
        </Alert>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="mt-8 max-w-2xl rounded-[4px] border border-line p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-[3px] bg-accent-soft text-accent-ink">
            <ShoppingCart {...icon} />
          </span>
          <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-ink">No orders yet.</h2>
          <p className="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
            When you place a wholesale order it will appear here with its reference, GST invoice and tracking
            timeline.
          </p>
          <Link to="/catalog" className="btn btn-primary mt-6">
            Browse medicines
            <ArrowRight {...icon} />
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && visible.length === 0 && (
        <div className="mt-8 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-ink">No {filter.toLowerCase()} orders.</p>
          <button type="button" onClick={() => setFilter('All')} className="link mt-2 text-[14px]">
            Show all {orders.length} order{orders.length === 1 ? '' : 's'}
          </button>
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="mt-6 space-y-4">
          {visible.map((order) => (
            <article key={order.id} className="rounded-[4px] border border-line bg-bg">
              <div className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
                <div className="md:col-span-3">
                  <p className="tnum text-[15px] font-semibold tracking-[0.01em] text-ink">{order.reference}</p>
                  <p className="mt-1 text-[13px] text-ink-3">{formatDateTime(order.createdAt)}</p>
                </div>
                <div className="min-w-0 md:col-span-4">
                  <p className="line-clamp-1 text-[14px] text-ink-2" title={itemsSummary(order)}>
                    {itemsSummary(order)}
                  </p>
                  <p className="mt-1 text-[12px] text-ink-3">
                    {order.items.reduce((sum, item) => sum + item.quantity, 0)} packs · {order.items.length} line
                    {order.items.length === 1 ? '' : 's'} · PIN {order.delivery?.pincode}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-[12px] text-ink-3 md:hidden">Net order value</p>
                  <p className="tnum text-[17px] font-semibold text-ink">{inr(order.total)}</p>
                </div>
                <div className="md:col-span-3 md:text-right">
                  <StatusBadge status={order.status} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <Link to={`/orders/confirmation/${order.reference}`} className="link text-[13px]">
                    View GST invoice
                  </Link>
                  <Link to={`/track/${order.reference}`} className="link text-[13px]">
                    Track order
                  </Link>
                </div>
                {order.status === 'Pending' && confirmId !== order.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmId(order.id);
                      setActionError(null);
                    }}
                    className="btn btn-danger btn-sm"
                  >
                    Cancel order
                  </button>
                )}
              </div>

              {confirmId === order.id && (
                <div className="border-t border-line bg-surface px-5 py-4">
                  <p className="text-[14px] font-medium text-ink">Cancel order {order.reference}?</p>
                  <p className="mt-1 max-w-[64ch] text-[13px] leading-relaxed text-ink-2">
                    The order has not been confirmed yet, so no stock has been deducted. Cancelling closes the
                    request; you can place a fresh order at any time.
                  </p>
                  {actionError?.id === order.id && (
                    <Alert tone="danger" className="mt-3">
                      {actionError.message}
                    </Alert>
                  )}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => cancelOrder(order)}
                      disabled={busyId === order.id}
                      className="btn btn-danger btn-sm"
                    >
                      {busyId === order.id ? 'Cancelling…' : 'Yes, cancel this order'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      disabled={busyId === order.id}
                      className="btn btn-outline btn-sm"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
