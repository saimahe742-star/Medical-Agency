import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, CircleCheck, Printer, Truck } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import { useAuth } from '../context/AuthContext';
import { apiError, formatDateTime, GST_RATE, inr, pad2, round2 } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

function DetailRow({ label, children }) {
  return (
    <div className="grid grid-cols-[104px_1fr] gap-3 border-b border-line py-2.5 text-[13px] last:border-b-0">
      <dt className="text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words text-ink-2">{children}</dd>
    </div>
  );
}

export default function OrderConfirmation() {
  const { reference } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const justPlaced = Boolean(location.state?.justPlaced);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/orders/track/${encodeURIComponent(reference || '')}`)
      .then(({ data }) => {
        if (active) setOrder(data.order);
      })
      .catch((err) => {
        if (!active) return;
        setError(apiError(err, 'This order could not be loaded.').message);
        setOrder(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reference, reloadKey]);

  if (loading) {
    return (
      <div className="container-x py-20" role="status" aria-live="polite">
        <p className="text-sm text-ink-3">Loading order confirmation…</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-x py-20">
        <div className="mx-auto max-w-lg rounded-[4px] border border-line p-8 text-center">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">Order not found</h1>
          <p className="mx-auto mt-2 max-w-[44ch] text-[14px] leading-relaxed text-ink-2">
            {error || 'No order matches this reference. Check the reference on your invoice or order history.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="btn btn-primary">
              Try again
            </button>
            <Link to="/track" className="btn btn-outline">
              Track an order
            </Link>
            <Link to="/catalog" className="btn btn-quiet">
              Catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const items = order.items || [];
  const client = order.client || {};
  const delivery = order.delivery || {};
  const dispatch = order.deliveryDetails || {};
  const lineGst = (item) => round2((Number(item.lineTotal) * Number(item.gstRate ?? GST_RATE)) / 100);
  const historyHref = user && user.role === 'client' ? '/orders' : '/catalog';
  const historyLabel = user && user.role === 'client' ? 'All your orders' : 'Back to catalogue';

  return (
    <div className="container-x py-10 lg:py-12">
      {/* Heading */}
      <header className="no-print border-b border-line pb-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-[62ch]">
            <p className="flex items-center gap-2 text-[13px] font-medium text-ok">
              <CircleCheck {...icon} />
              {justPlaced ? 'Order placed' : 'Order confirmation'}
            </p>
            <h1 className="mt-3 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
              Order confirmation
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              Reference <span className="tnum font-medium text-ink">{order.reference}</span> was placed on{' '}
              {formatDateTime(order.createdAt)}. The wholesale desk confirms stock before dispatch.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/track/${order.reference}`} className="btn btn-primary">
              <Truck {...icon} />
              Track order &amp; dispatch timeline
            </Link>
            <button type="button" onClick={() => window.print()} className="btn btn-outline">
              <Printer {...icon} />
              Print GST invoice
            </button>
          </div>
        </div>
      </header>

      {/* Reference strip */}
      <div className="no-print grid gap-px border-x border-b border-line bg-line sm:grid-cols-3">
        <div className="bg-bg px-5 py-4">
          <p className="text-[12px] text-ink-3">Order reference</p>
          <p className="tnum mt-1 text-[18px] font-semibold tracking-[-0.01em] text-ink">{order.reference}</p>
        </div>
        <div className="bg-bg px-5 py-4">
          <p className="text-[12px] text-ink-3">GST tax invoice number</p>
          <p className="tnum mt-1 text-[18px] font-semibold tracking-[-0.01em] text-ink">{order.invoiceNumber}</p>
        </div>
        <div className="bg-bg px-5 py-4">
          <p className="text-[12px] text-ink-3">Current status</p>
          <div className="mt-1.5">
            <StatusBadge status={order.status} />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* GST tax invoice */}
        <section className="lg:col-span-8" aria-label="GST tax invoice">
          <div className="rounded-[4px] border border-line bg-bg p-6 print-plain sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-ink pb-5">
              <div>
                <p className="text-[18px] font-semibold tracking-[-0.015em] text-ink">Sakthimurugan Medical Agency</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                  50, 1st Floor, Kamaraj Street, Erode,
                  <br />
                  Tamil Nadu – 638001
                </p>
                <p className="tnum mt-1 text-[13px] text-ink-2">9994446994 / 9865730150</p>
                <p className="mt-1 text-[12px] text-ink-3">Drug licence: Form 20B &amp; 21B</p>
              </div>
              <div className="sm:text-right">
                <p className="text-[15px] font-semibold text-ink">GST tax invoice</p>
                <p className="tnum mt-1.5 text-[13px] text-ink-2">
                  Invoice no. <span className="font-medium text-ink">{order.invoiceNumber}</span>
                </p>
                <p className="text-[13px] text-ink-2">
                  Invoice date <span className="tnum font-medium text-ink">{formatDateTime(order.createdAt)}</span>
                </p>
                <p className="tnum text-[13px] text-ink-2">
                  Order ref. <span className="font-medium text-ink">{order.reference}</span>
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-[12px] text-ink-3">Billed to</p>
                <p className="mt-1.5 text-[15px] font-medium text-ink">
                  {client.businessName || 'Registered business client'}
                </p>
                {client.name && <p className="text-[13px] text-ink-2">{client.name}</p>}
                {client.gstin && <p className="tnum mt-1 text-[13px] text-ink-2">GSTIN {client.gstin}</p>}
                {client.drugLicense && <p className="tnum text-[13px] text-ink-2">Drug licence {client.drugLicense}</p>}
              </div>
              <div>
                <p className="text-[12px] text-ink-3">Dispatched to</p>
                <p className="mt-1.5 text-[15px] font-medium text-ink">
                  {delivery.contactName || client.name || '—'}
                  <span className="tnum font-normal text-ink-2"> · {delivery.phone || '—'}</span>
                </p>
                <p className="mt-1 max-w-[38ch] text-[13px] leading-relaxed text-ink-2">{delivery.address}</p>
                <p className="tnum mt-1 text-[13px] text-ink-2">
                  {delivery.region ? `${delivery.region} region · ` : ''}PIN {delivery.pincode}
                </p>
              </div>
            </div>

            <div className="mt-7 overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-ink">
                    <th scope="col" className="py-2.5 pr-3 text-[12px] font-medium text-ink-3">
                      #
                    </th>
                    <th scope="col" className="py-2.5 pr-3 text-[12px] font-medium text-ink-3">
                      Medicine
                    </th>
                    <th scope="col" className="hidden py-2.5 pr-3 text-[12px] font-medium text-ink-3 sm:table-cell">
                      Pack &amp; maker
                    </th>
                    <th scope="col" className="py-2.5 pr-3 text-right text-[12px] font-medium text-ink-3">
                      Qty
                    </th>
                    <th scope="col" className="py-2.5 pr-3 text-right text-[12px] font-medium text-ink-3">
                      Rate
                    </th>
                    <th scope="col" className="py-2.5 pr-3 text-right text-[12px] font-medium text-ink-3">
                      GST
                    </th>
                    <th scope="col" className="py-2.5 text-right text-[12px] font-medium text-ink-3">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={`${item.name}-${index}`} className="border-b border-line align-top">
                      <td className="tnum py-3.5 pr-3 text-[13px] text-ink-3">{pad2(index + 1)}</td>
                      <td className="py-3.5 pr-3">
                        <p className="text-[14px] font-medium text-ink">{item.name}</p>
                        <p className="mt-0.5 max-w-[34ch] text-[12px] leading-snug text-ink-3">{item.salt}</p>
                      </td>
                      <td className="hidden py-3.5 pr-3 sm:table-cell">
                        <p className="text-[13px] text-ink-2">{item.packSize}</p>
                        <p className="mt-0.5 text-[12px] text-ink-3">{item.manufacturer}</p>
                      </td>
                      <td className="tnum py-3.5 pr-3 text-right text-[14px] text-ink">{item.quantity}</td>
                      <td className="tnum py-3.5 pr-3 text-right text-[14px] text-ink">{inr(item.wholesaleRate)}</td>
                      <td className="tnum py-3.5 pr-3 text-right text-[13px] text-ink-2">
                        <span className="block">{inr(lineGst(item))}</span>
                        <span className="block text-[12px] text-ink-3">{item.gstRate ?? GST_RATE}%</span>
                      </td>
                      <td className="tnum py-3.5 text-right text-[14px] font-medium text-ink">
                        {inr(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <dl className="w-full max-w-[320px] space-y-2.5 text-[14px]">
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
                  <dd className="tnum text-[22px] font-semibold tracking-[-0.02em] text-ink">{inr(order.total)}</dd>
                </div>
              </dl>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-ink-3">
              Amounts in Indian Rupees. Wholesale rates are exclusive of GST; GST is shown separately at {GST_RATE}%.
              Fulfilment hub: Sakthimurugan Medical Agency, 50, 1st Floor, Kamaraj Street, Erode – 638001.
            </p>

            <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5 text-[12px] text-ink-3">
              <p>This is a computer-generated GST invoice.</p>
              <p className="text-right">
                <span className="block text-[13px] font-medium text-ink">For Sakthimurugan Medical Agency</span>
                Authorised signatory
              </p>
            </div>
          </div>
        </section>

        {/* Side details */}
        <aside className="no-print space-y-6 lg:col-span-4">
          <div className="rounded-[4px] border border-line bg-bg">
            <h2 className="border-b border-line px-5 py-4 text-[16px] font-semibold tracking-[-0.01em] text-ink">
              Delivery details
            </h2>
            <dl className="px-5 py-3">
              <DetailRow label="Contact">
                {delivery.contactName || '—'}
                <span className="tnum"> · {delivery.phone || '—'}</span>
              </DetailRow>
              <DetailRow label="Address">{delivery.address || '—'}</DetailRow>
              <DetailRow label="Region">
                {delivery.region || '—'} <span className="tnum">· PIN {delivery.pincode}</span>
              </DetailRow>
              {delivery.notes && <DetailRow label="Order notes">{delivery.notes}</DetailRow>}
              {dispatch.assignedTo && (
                <DetailRow label="Delivery person">
                  {dispatch.assignedTo}
                  {dispatch.phone && <span className="tnum"> · {dispatch.phone}</span>}
                  {dispatch.vehicle && <span className="tnum block text-ink-3">Vehicle {dispatch.vehicle}</span>}
                </DetailRow>
              )}
            </dl>
          </div>

          <div className="rounded-[4px] border border-line bg-bg">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Dispatch status</h2>
              <StatusBadge status={order.status} />
            </div>
            <div className="px-5 py-5">
              <Timeline history={order.statusHistory || []} status={order.status} compact />
            </div>
            <div className="border-t border-line px-5 py-4">
              <Link to={`/track/${order.reference}`} className="link inline-flex items-center gap-2 text-[14px]">
                Open the full tracking page
              </Link>
            </div>
          </div>

          <p className="text-[13px] leading-relaxed text-ink-3">
            Need to change the delivery? Call the wholesale desk at{' '}
            <a href="tel:+919994446994" className="link tnum">
              9994446994
            </a>{' '}
            with reference <span className="tnum">{order.reference}</span> before the order is dispatched.
          </p>

          <Link to={historyHref} className="inline-flex items-center gap-2 text-[14px] font-medium text-ink-2 hover:text-ink">
            <ArrowLeft {...icon} />
            {historyLabel}
          </Link>
        </aside>
      </div>

      {/* Printed header (only on paper) */}
      <Alert tone="info" className="no-print mt-10">
        Keep this reference for tracking: <span className="tnum font-medium">{order.reference}</span>. You can look it
        up any time from the <Link to="/track" className="link">tracking page</Link>.
      </Alert>
    </div>
  );
}
