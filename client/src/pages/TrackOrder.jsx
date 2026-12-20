import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import { useAuth } from '../context/AuthContext';
import { apiError, formatDateTime, GST_RATE, inr, pad2, STATUS_META } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-3 border-b border-line py-2.5 text-[13px] last:border-b-0">
      <dt className="text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words text-ink-2">{children}</dd>
    </div>
  );
}

export default function TrackOrder() {
  const { reference: referenceParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [input, setInput] = useState(referenceParam || '');
  const [formError, setFormError] = useState('');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setInput(referenceParam || '');
    setFormError('');
  }, [referenceParam]);

  useEffect(() => {
    if (!referenceParam) {
      setOrder(null);
      setError('');
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    setOrder(null);
    api
      .get(`/orders/track/${encodeURIComponent(referenceParam)}`)
      .then(({ data }) => {
        if (active) setOrder(data.order);
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'This order could not be found.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [referenceParam, reloadKey]);

  const submit = (event) => {
    event.preventDefault();
    const ref = input.trim().toUpperCase();
    if (!ref) {
      setFormError('Enter an order reference to track, for example SMA-20261220-7F3K9M2Q4X.');
      return;
    }
    setFormError('');
    if (ref === referenceParam) setReloadKey((key) => key + 1);
    else navigate(`/track/${encodeURIComponent(ref)}`);
  };

  const historyHref = user && user.role === 'client' ? '/orders' : user ? '/admin' : '/login';
  const historyLabel =
    user && user.role === 'client'
      ? 'Open your order history'
      : user
        ? 'Open the control hub'
        : 'Sign in to see all your orders';

  return (
    <div className="container-x py-10 lg:py-12">
      <div className="max-w-[68ch]">
        <p className="text-[13px] font-medium text-ink-2">Order tracking</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
          Follow a wholesale order.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          Enter the order reference from your confirmation or GST invoice. The timeline below is built only from
          the status updates the wholesale desk has actually recorded — nothing is estimated.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="mt-7 flex max-w-[600px] flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label htmlFor="track-reference" className="sr-only">
            Order reference
          </label>
          <input
            id="track-reference"
            value={input}
            onChange={(event) => {
              setInput(event.target.value.toUpperCase());
              if (formError) setFormError('');
            }}
            placeholder="e.g. SMA-20261220-7F3K9M2Q4X"
            autoComplete="off"
            spellCheck="false"
            aria-invalid={formError ? 'true' : undefined}
            aria-describedby={formError ? 'track-reference-error' : undefined}
            className="input tnum h-11 text-[15px] tracking-[0.03em]"
          />
        </div>
        <button type="submit" className="btn btn-primary h-11 shrink-0 px-5">
          <Search {...icon} />
          Track order
        </button>
      </form>
      {formError && (
        <p id="track-reference-error" className="field-error">
          {formError}
        </p>
      )}
      <p className="mt-3 text-[13px] text-ink-3">
        <Link to={historyHref} className="link">
          {historyLabel}
        </Link>
      </p>

      {loading && (
        <p className="mt-10 text-sm text-ink-3" role="status" aria-live="polite">
          Looking up {referenceParam}…
        </p>
      )}

      {!loading && error && (
        <Alert tone="danger" className="mt-10 max-w-[680px]">
          {error} Check that the reference is complete — it looks like SMA-20261220-7F3K9M2Q4X.
        </Alert>
      )}

      {!loading && order && (
        <section className="mt-10" aria-label="Tracking result">
          <div className="flex flex-wrap items-start justify-between gap-5 border-y border-ink py-6">
            <div>
              <p className="text-[12px] text-ink-3">Order reference</p>
              <h2 className="tnum mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
                {order.reference}
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
                Placed {formatDateTime(order.createdAt)} · {order.items.length} line
                {order.items.length === 1 ? '' : 's'} · {order.client?.businessName || 'Registered business client'}
              </p>
            </div>
            <div className="sm:text-right">
              <StatusBadge status={order.status} />
              <p className="mt-3 max-w-[36ch] text-[13px] leading-relaxed text-ink-2">
                {STATUS_META[order.status]?.blurb}
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">Dispatch timeline</h3>
              <p className="mt-1.5 text-[13px] text-ink-3">
                Steps that have not happened yet are marked as not recorded.
              </p>
              <div className="mt-6">
                <Timeline history={order.statusHistory || []} status={order.status} />
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={`/orders/confirmation/${order.reference}`} className="btn btn-outline">
                  View GST invoice
                </Link>
                <Link to="/catalog" className="btn btn-quiet">
                  Continue shopping
                  <ArrowRight {...icon} />
                </Link>
              </div>
            </div>

            <aside className="space-y-6 lg:col-span-5">
              <div className="rounded-[4px] border border-line bg-bg">
                <h3 className="border-b border-line px-5 py-4 text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  Delivery
                </h3>
                <dl className="px-5 py-3">
                  <Row label="Contact">
                    {order.delivery.contactName}
                    <span className="tnum"> · {order.delivery.phone}</span>
                  </Row>
                  <Row label="Address">{order.delivery.address}</Row>
                  <Row label="Region">
                    {order.delivery.region || '—'} <span className="tnum">· PIN {order.delivery.pincode}</span>
                  </Row>
                  {order.deliveryDetails?.assignedTo && (
                    <Row label="Delivery person">
                      {order.deliveryDetails.assignedTo}
                      {order.deliveryDetails.phone && (
                        <span className="tnum"> · {order.deliveryDetails.phone}</span>
                      )}
                      {order.deliveryDetails.vehicle && (
                        <span className="tnum block text-ink-3">Vehicle {order.deliveryDetails.vehicle}</span>
                      )}
                    </Row>
                  )}
                </dl>
              </div>

              <div className="rounded-[4px] border border-line bg-bg">
                <h3 className="border-b border-line px-5 py-4 text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  Order summary
                </h3>
                <ul className="px-5 pt-2">
                  {order.items.map((item, index) => (
                    <li
                      key={`${item.name}-${index}`}
                      className="flex items-baseline justify-between gap-4 border-b border-line py-3 text-[14px] last:border-b-0"
                    >
                      <span className="min-w-0 text-ink-2">
                        <span className="tnum mr-2 text-[12px] text-ink-3">{pad2(index + 1)}</span>
                        <span className="font-medium text-ink">{item.name}</span>
                        <span className="tnum"> × {item.quantity}</span>
                      </span>
                      <span className="tnum shrink-0 font-medium text-ink">{inr(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-2.5 border-t border-line px-5 py-4 text-[14px]">
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-2">Subtotal</dt>
                    <dd className="tnum font-medium text-ink">{inr(order.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-2">GST at {GST_RATE}%</dt>
                    <dd className="tnum font-medium text-ink">{inr(order.gstAmount)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-ink pt-2.5">
                    <dt className="font-medium text-ink">Net order value</dt>
                    <dd className="tnum text-[20px] font-semibold tracking-[-0.02em] text-ink">{inr(order.total)}</dd>
                  </div>
                </dl>
                <p className="border-t border-line px-5 py-3 text-[12px] leading-relaxed text-ink-3">
                  Prices are those recorded when the order was placed.
                </p>
              </div>
            </aside>
          </div>
        </section>
      )}
    </div>
  );
}
