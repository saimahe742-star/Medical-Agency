import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Printer, Search, Truck, X } from 'lucide-react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import StatusBadge from '../../components/StatusBadge';
import Timeline from '../../components/Timeline';
import TextField from '../../components/TextField';
import { apiError, cx, formatDateTime, GST_RATE, inr, pad2, round2, STATUS_FLOW } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const STATUS_TABS = ['All', ...STATUS_FLOW, 'Cancelled'];

/** Client-side mirror of the server lifecycle (the API stays the source of truth). */
const NEXT_ACTIONS = {
  Pending: [
    { status: 'Confirmed', tone: 'primary', label: 'Confirm order' },
    { status: 'Cancelled', tone: 'danger', label: 'Cancel order' },
  ],
  Confirmed: [
    { status: 'Processing', tone: 'primary', label: 'Start processing' },
    { status: 'Cancelled', tone: 'danger', label: 'Cancel order' },
  ],
  Processing: [
    { status: 'Dispatched', tone: 'primary', label: 'Dispatch order' },
    { status: 'Cancelled', tone: 'danger', label: 'Cancel order' },
  ],
  Dispatched: [{ status: 'Delivered', tone: 'primary', label: 'Mark as delivered' }],
  Delivered: [],
  Cancelled: [],
};

const ACTION_COPY = {
  Confirmed: {
    title: 'Confirm this order',
    helper:
      'Stock is deducted from inventory when the order is confirmed. Check that every line still has enough packs on hand — the server will refuse the confirmation if any line is short.',
    placeholder: 'Optional note for the client, e.g. stock verified and invoice raised.',
    confirm: 'Confirm & deduct stock',
  },
  Processing: {
    title: 'Start processing',
    helper: 'Marks the order as being packed at the Erode dispatch hub. Stock stays deducted from confirmation.',
    placeholder: 'Optional note, e.g. packed and awaiting the delivery route.',
    confirm: 'Move to processing',
  },
  Dispatched: {
    title: 'Dispatch this order',
    helper:
      'Record the delivery person and contact number before dispatch. These details appear on the client’s tracking page.',
    placeholder: 'Optional note, e.g. handed to the Erode route.',
    confirm: 'Dispatch order',
  },
  Delivered: {
    title: 'Mark as delivered',
    helper: 'Confirm that the packs reached the delivery point. This closes the order.',
    placeholder: 'Optional note, e.g. received by the pharmacist in charge.',
    confirm: 'Mark as delivered',
  },
  Cancelled: {
    title: 'Cancel this order',
    helper:
      'Cancelling is final. If stock was already deducted at confirmation, it is returned to inventory automatically.',
    placeholder: 'Optional reason, e.g. duplicate order raised by the client.',
    confirm: 'Cancel this order',
  },
};

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-ink-3">{label}</dt>
      <dd className="mt-1 break-words text-[14px] leading-snug text-ink">{children}</dd>
    </div>
  );
}

export default function AdminOrdersTab({ focusOrderId = null, onChanged }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(focusOrderId);
  const [action, setAction] = useState(null); // { status, note, assignedTo, phone, vehicle, errors }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState(null); // { tone, message }
  const [confirmCancel, setConfirmCancel] = useState(false);

  const listRef = useRef(null);
  const scrolledFor = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/admin/orders')
      .then(({ data }) => {
        if (active) setOrders(data.orders || []);
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'Wholesale orders could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  // Jump to an order chosen from the overview table.
  useEffect(() => {
    if (!focusOrderId) return;
    setTab('All');
    setSearch('');
    setExpandedId(focusOrderId);
    setAction(null);
    setConfirmCancel(false);
  }, [focusOrderId]);

  useEffect(() => {
    if (!expandedId || loading || scrolledFor.current === expandedId) return;
    const node = listRef.current?.querySelector(`[data-order-id="${expandedId}"]`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      scrolledFor.current = expandedId;
    }
  }, [expandedId, loading, orders]);

  const counts = useMemo(() => {
    const map = { All: orders.length };
    orders.forEach((order) => {
      map[order.status] = (map[order.status] || 0) + 1;
    });
    return map;
  }, [orders]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (tab !== 'All' && order.status !== tab) return false;
      if (!q) return true;
      const haystack = [
        order.reference,
        order.invoiceNumber,
        order.client?.businessName,
        order.client?.name,
        order.client?.gstin,
        order.delivery?.pincode,
        order.delivery?.region,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, tab, search]);

  const toggle = (orderId) => {
    setExpandedId((current) => (current === orderId ? null : orderId));
    setAction(null);
    setConfirmCancel(false);
    setActionError('');
  };

  const openAction = (order, status) => {
    setActionError('');
    setConfirmCancel(false);
    setAction({
      orderId: order.id,
      status,
      note: '',
      assignedTo: order.deliveryDetails?.assignedTo || '',
      phone: order.deliveryDetails?.phone || '',
      vehicle: order.deliveryDetails?.vehicle || '',
      errors: {},
    });
  };

  const updateAction = (key, value) => {
    setAction((current) => {
      if (!current) return current;
      const errors = { ...current.errors };
      delete errors[key];
      return { ...current, [key]: value, errors };
    });
  };

  const submitAction = async (order) => {
    if (!action || busy) return;
    const errors = {};
    if (action.status === 'Dispatched') {
      if (!action.assignedTo.trim()) errors.assignedTo = 'Enter the delivery person.';
      if (!/^[0-9+\-\s]{10,15}$/.test(action.phone.trim())) {
        errors.phone = 'Enter a contact number (10–15 digits).';
      }
    }
    if (Object.keys(errors).length > 0) {
      setAction((current) => ({ ...current, errors }));
      return;
    }

    const payload = { status: action.status, note: action.note.trim() };
    if (action.status === 'Dispatched') {
      payload.deliveryDetails = {
        assignedTo: action.assignedTo.trim(),
        phone: action.phone.trim(),
        vehicle: action.vehicle.trim(),
      };
    }

    setBusy(true);
    setActionError('');
    try {
      const { data } = await api.patch(`/admin/orders/${order.id}/status`, payload);
      const updated = data.order;
      setOrders((current) => current.map((item) => (item.id === order.id ? updated : item)));
      setAction(null);
      setConfirmCancel(false);
      setNotice({ tone: action.status === 'Cancelled' ? 'info' : 'ok', message: `${order.reference} moved to ${action.status}.` });
      onChanged?.();
    } catch (err) {
      const parsed = apiError(err, 'The order status could not be updated.');
      setActionError(parsed.message);
      if (Object.keys(parsed.errors).length > 0) {
        setAction((current) => (current ? { ...current, errors: { ...current.errors, ...parsed.errors } } : current));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Wholesale orders</h2>
          <p className="mt-1 max-w-[72ch] text-[14px] leading-relaxed text-ink-2">
            Confirm pending orders, record dispatch details and move each order through the lifecycle. Stock is
            deducted on confirmation and returned automatically if a confirmed order is cancelled.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setReloadKey((key) => key + 1);
            setNotice(null);
          }}
          disabled={loading}
          className="btn btn-outline btn-sm"
        >
          Refresh orders
        </button>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-5">
          {notice.message}
        </Alert>
      )}

      <div className="no-scrollbar mt-6 flex overflow-x-auto border-b border-line" role="tablist" aria-label="Filter orders by status">
        {STATUS_TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => {
              setTab(name);
              setAction(null);
              setConfirmCancel(false);
            }}
            className={cx(
              'inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3.5 text-[14px] font-medium transition-colors duration-150',
              tab === name ? 'border-accent text-ink' : 'border-transparent text-ink-3 hover:text-ink'
            )}
          >
            {name}
            <span className="tnum text-[12px] font-normal text-ink-3">{counts[name] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[360px]">
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders by reference, client, GSTIN or pincode
          </label>
          <Search {...icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            id="admin-order-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Reference, client, GSTIN or pincode"
            className="input pl-10"
          />
        </div>
        <p className="text-[13px] text-ink-3" role="status" aria-live="polite">
          <span className="tnum font-medium text-ink">{visible.length}</span> of{' '}
          <span className="tnum font-medium text-ink">{orders.length}</span> orders shown
        </p>
      </div>

      {loading && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading wholesale orders…
        </p>
      )}

      {!loading && error && (
        <Alert tone="danger" className="mt-6">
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

      {!loading && !error && visible.length === 0 && (
        <div className="mt-8 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[16px] font-medium text-ink">
            {orders.length === 0 ? 'No wholesale orders have been placed yet.' : 'No orders match this view.'}
          </p>
          <p className="mx-auto mt-1.5 max-w-[52ch] text-[14px] leading-relaxed text-ink-2">
            {orders.length === 0
              ? 'Orders placed by approved business clients appear here for confirmation and dispatch.'
              : 'Try another status tab or clear the search.'}
          </p>
          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setTab('All');
                setSearch('');
              }}
              className="btn btn-outline btn-sm mt-5"
            >
              Show all orders
            </button>
          )}
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <ul ref={listRef} className="mt-7 space-y-3">
          {visible.map((order) => {
            const expanded = expandedId === order.id;
            const client = order.client || {};
            const delivery = order.delivery || {};
            const actions = NEXT_ACTIONS[order.status] || [];
            const activeAction = action?.orderId === order.id ? action : null;
            const copy = activeAction ? ACTION_COPY[activeAction.status] : null;
            const itemCount = (order.items || []).reduce((sum, item) => sum + item.quantity, 0);

            return (
              <li
                key={order.id}
                data-order-id={order.id}
                className={cx(
                  'scroll-mt-6 rounded-[4px] border bg-bg',
                  expanded ? 'border-line-strong' : 'border-line'
                )}
              >
                {/* Row summary */}
                <div className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
                  <div className="min-w-0 md:col-span-3">
                    <p className="tnum text-[15px] font-semibold tracking-[0.01em] text-ink">{order.reference}</p>
                    <p className="mt-1 text-[13px] text-ink-3">{formatDateTime(order.createdAt)}</p>
                  </div>
                  <div className="min-w-0 md:col-span-4">
                    <p className="truncate text-[14px] font-medium text-ink" title={client.businessName || client.name}>
                      {client.businessName || client.name || 'Client'}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-ink-3">
                      {itemCount} pack{itemCount === 1 ? '' : 's'} · {(order.items || []).length} line
                      {(order.items || []).length === 1 ? '' : 's'} ·{' '}
                      {delivery.region || 'Region'} PIN <span className="tnum">{delivery.pincode || '—'}</span>
                    </p>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-[12px] text-ink-3 md:hidden">Net order value</p>
                    <p className="tnum text-[16px] font-semibold text-ink">{inr(order.total)}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 md:col-span-3 md:justify-end">
                    <StatusBadge status={order.status} />
                    <button
                      type="button"
                      onClick={() => toggle(order.id)}
                      aria-expanded={expanded}
                      className="btn btn-outline btn-sm"
                    >
                      {expanded ? 'Close' : 'Open'}
                      <ChevronDown
                        {...icon}
                        className={cx('transition-transform duration-150', expanded && 'rotate-180')}
                      />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-line bg-surface px-5 py-6">
                    <div className="grid gap-6 lg:grid-cols-12">
                      {/* Left: items + totals */}
                      <div className="lg:col-span-7">
                        <div className="overflow-x-auto rounded-[4px] border border-line bg-bg">
                          <table className="w-full min-w-[540px] border-collapse text-left">
                            <thead>
                              <tr className="border-b border-line">
                                <th scope="col" className="th">#</th>
                                <th scope="col" className="th">Medicine</th>
                                <th scope="col" className="th text-right">Qty</th>
                                <th scope="col" className="th text-right">Rate</th>
                                <th scope="col" className="th text-right">GST</th>
                                <th scope="col" className="th text-right">Line total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(order.items || []).map((item, index) => (
                                <tr key={`${item.name}-${index}`} className="border-b border-line last:border-b-0">
                                  <td className="td tnum text-[13px] text-ink-3">{pad2(index + 1)}</td>
                                  <td className="td">
                                    <p className="font-medium text-ink">{item.name}</p>
                                    <p className="mt-0.5 max-w-[300px] text-[12px] leading-snug text-ink-3">
                                      {item.salt}
                                    </p>
                                    <p className="mt-0.5 text-[12px] text-ink-3">
                                      {item.packSize} · {item.manufacturer}
                                    </p>
                                  </td>
                                  <td className="td tnum text-right font-medium text-ink">{item.quantity}</td>
                                  <td className="td tnum whitespace-nowrap text-right text-ink-2">
                                    {inr(item.wholesaleRate)}
                                  </td>
                                  <td className="td tnum whitespace-nowrap text-right text-[13px] text-ink-2">
                                    {inr(round2((Number(item.lineTotal) * Number(item.gstRate ?? GST_RATE)) / 100))}
                                    <span className="block text-[12px] text-ink-3">{item.gstRate ?? GST_RATE}%</span>
                                  </td>
                                  <td className="td tnum whitespace-nowrap text-right font-medium text-ink">
                                    {inr(item.lineTotal)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <dl className="ml-auto mt-4 max-w-[320px] space-y-2 text-[14px]">
                          <div className="flex justify-between gap-6">
                            <dt className="text-ink-2">Subtotal</dt>
                            <dd className="tnum font-medium text-ink">{inr(order.subtotal)}</dd>
                          </div>
                          <div className="flex justify-between gap-6">
                            <dt className="text-ink-2">GST at {GST_RATE}%</dt>
                            <dd className="tnum font-medium text-ink">{inr(order.gstAmount)}</dd>
                          </div>
                          <div className="flex items-baseline justify-between gap-6 border-t border-ink pt-2.5">
                            <dt className="font-medium text-ink">Net order value</dt>
                            <dd className="tnum text-[20px] font-semibold tracking-[-0.02em] text-ink">
                              {inr(order.total)}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-5 flex flex-wrap gap-3">
                          <Link
                            to={`/orders/confirmation/${order.reference}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline btn-sm"
                          >
                            <Printer {...icon} />
                            Open GST invoice
                          </Link>
                          <Link to={`/track/${order.reference}`} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm">
                            Client tracking view
                          </Link>
                        </div>
                      </div>

                      {/* Right: client, delivery, status flow */}
                      <div className="space-y-4 lg:col-span-5">
                        <section className="rounded-[4px] border border-line bg-bg p-5">
                          <h3 className="text-[14px] font-semibold text-ink">Client &amp; delivery</h3>
                          <dl className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                            <Field label="Business">{client.businessName || '—'}</Field>
                            <Field label="Contact person">
                              {client.name || '—'}
                              {client.phone && <span className="tnum block text-[13px] text-ink-3">{client.phone}</span>}
                            </Field>
                            <Field label="GSTIN">
                              <span className="tnum">{client.gstin || '—'}</span>
                            </Field>
                            <Field label="Drug licence">
                              <span className="tnum">{client.drugLicense || '—'}</span>
                            </Field>
                            <div className="sm:col-span-2">
                              <Field label="Deliver to">
                                {delivery.contactName || client.name || '—'}
                                <span className="tnum"> · {delivery.phone || '—'}</span>
                                <span className="mt-1 block text-[13px] text-ink-2">{delivery.address || '—'}</span>
                                <span className="tnum mt-0.5 block text-[13px] text-ink-3">
                                  {delivery.region || 'Region'} · PIN {delivery.pincode || '—'}
                                </span>
                              </Field>
                            </div>
                            {delivery.notes && (
                              <div className="sm:col-span-2">
                                <Field label="Client notes">{delivery.notes}</Field>
                              </div>
                            )}
                            {(order.deliveryDetails?.assignedTo || order.deliveryDetails?.phone) && (
                              <div className="sm:col-span-2">
                                <Field label="Recorded dispatch details">
                                  {order.deliveryDetails.assignedTo || '—'}
                                  <span className="tnum"> · {order.deliveryDetails.phone || '—'}</span>
                                  {order.deliveryDetails.vehicle && (
                                    <span className="tnum block text-[13px] text-ink-3">
                                      Vehicle {order.deliveryDetails.vehicle}
                                    </span>
                                  )}
                                </Field>
                              </div>
                            )}
                          </dl>
                        </section>

                        <section className="rounded-[4px] border border-line bg-bg p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-[14px] font-semibold text-ink">Recorded status history</h3>
                            <Link to={`/track/${order.reference}`} target="_blank" rel="noreferrer" className="link text-[13px]">
                              Full tracking page
                            </Link>
                          </div>
                          <div className="mt-5">
                            <Timeline history={order.statusHistory || []} status={order.status} compact />
                          </div>
                        </section>

                        {/* Lifecycle actions */}
                        <section className="rounded-[4px] border border-line-strong bg-bg p-5" aria-label="Order actions">
                          <h3 className="text-[14px] font-semibold text-ink">Update order</h3>

                          {actions.length === 0 && (
                            <p className="mt-2 text-[13px] leading-relaxed text-ink-3">
                              {order.status === 'Delivered'
                                ? 'This order is delivered and closed. No further status changes are allowed.'
                                : 'This order was cancelled. No further status changes are allowed.'}
                            </p>
                          )}

                          {actions.length > 0 && !activeAction && (
                            <>
                              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                                {order.status === 'Pending' && 'Verify stock, then confirm the order or cancel it.'}
                                {order.status === 'Confirmed' && 'Stock has been deducted. Start packing when ready.'}
                                {order.status === 'Processing' &&
                                  'Add the delivery person and contact number when dispatching.'}
                                {order.status === 'Dispatched' && 'Close the order once the client receives the packs.'}
                              </p>
                              <div className="mt-4 flex flex-wrap gap-2.5">
                                {actions.map((item) =>
                                  item.tone === 'danger' ? (
                                    <button
                                      key={item.status}
                                      type="button"
                                      onClick={() => openAction(order, item.status)}
                                      className="btn btn-danger btn-sm"
                                    >
                                      {item.label}
                                    </button>
                                  ) : (
                                    <button
                                      key={item.status}
                                      type="button"
                                      onClick={() => openAction(order, item.status)}
                                      className="btn btn-primary btn-sm"
                                    >
                                      {item.label}
                                      <ArrowRight {...icon} />
                                    </button>
                                  )
                                )}
                              </div>
                            </>
                          )}

                          {activeAction && copy && (
                            <form
                              noValidate
                              onSubmit={(event) => {
                                event.preventDefault();
                                submitAction(order);
                              }}
                              className="mt-3"
                            >
                              <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{copy.title}</p>
                              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{copy.helper}</p>

                              {activeAction.status === 'Cancelled' && order.stockDeducted && (
                                <Alert tone="warn" className="mt-4">
                                  Stock was deducted when this order was confirmed. Cancelling now returns every
                                  pack to inventory.
                                </Alert>
                              )}

                              {activeAction.status === 'Dispatched' && (
                                <div className="mt-4 space-y-4">
                                  <TextField
                                    id={`dispatch-person-${order.id}`}
                                    label="Delivery person"
                                    required
                                    value={activeAction.assignedTo}
                                    onChange={(event) => updateAction('assignedTo', event.target.value)}
                                    error={activeAction.errors.assignedTo}
                                    placeholder="Name of the delivery person"
                                    autoComplete="off"
                                  />
                                  <div className="grid gap-4 sm:grid-cols-2">
                                    <TextField
                                      id={`dispatch-phone-${order.id}`}
                                      label="Contact number"
                                      required
                                      value={activeAction.phone}
                                      onChange={(event) =>
                                        updateAction('phone', event.target.value.replace(/[^0-9+\-\s]/g, '').slice(0, 15))
                                      }
                                      error={activeAction.errors.phone}
                                      inputMode="tel"
                                      placeholder="10-digit mobile number"
                                      autoComplete="off"
                                      className="tnum"
                                    />
                                    <TextField
                                      id={`dispatch-vehicle-${order.id}`}
                                      label="Vehicle number (optional)"
                                      value={activeAction.vehicle}
                                      onChange={(event) => updateAction('vehicle', event.target.value.toUpperCase().slice(0, 24))}
                                      error={activeAction.errors.vehicle}
                                      placeholder="e.g. TN 33 AB 1234"
                                      autoComplete="off"
                                      className="tnum"
                                    />
                                  </div>
                                </div>
                              )}

                              <div className="mt-4">
                                <TextField
                                  id={`action-note-${order.id}`}
                                  as="textarea"
                                  rows={2}
                                  label={activeAction.status === 'Cancelled' ? 'Reason (optional)' : 'Note (optional)'}
                                  value={activeAction.note}
                                  onChange={(event) => updateAction('note', event.target.value)}
                                  placeholder={copy.placeholder}
                                  error={activeAction.errors.note}
                                />
                                <p className="hint">Shown on the client&rsquo;s tracking timeline with this timestamp.</p>
                              </div>

                              {actionError && (
                                <Alert tone="danger" className="mt-4">
                                  {actionError}
                                </Alert>
                              )}

                              <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line pt-4">
                                {/* Distinct keys matter: React must swap the button node, not turn this
                                    reveal button into a submit button mid-click. */}
                                {activeAction.status === 'Cancelled' && !confirmCancel ? (
                                  <button
                                    key="cancel-reveal"
                                    type="button"
                                    onClick={() => setConfirmCancel(true)}
                                    disabled={busy}
                                    className="btn btn-danger btn-sm"
                                  >
                                    {copy.confirm}
                                  </button>
                                ) : activeAction.status === 'Cancelled' ? (
                                  <button key="cancel-confirm" type="submit" disabled={busy} className="btn btn-danger btn-sm">
                                    {busy ? 'Cancelling…' : `Yes, ${copy.confirm.toLowerCase()}`}
                                  </button>
                                ) : (
                                  <button key="submit-primary" type="submit" disabled={busy} className="btn btn-primary btn-sm">
                                    {activeAction.status === 'Dispatched' && <Truck {...icon} />}
                                    {busy ? 'Saving…' : copy.confirm}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAction(null);
                                    setActionError('');
                                    setConfirmCancel(false);
                                  }}
                                  disabled={busy}
                                  className="btn btn-outline btn-sm"
                                >
                                  <X {...icon} />
                                  {activeAction.status === 'Cancelled' && confirmCancel ? 'Keep order' : 'Back'}
                                </button>
                              </div>
                            </form>
                          )}
                        </section>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
