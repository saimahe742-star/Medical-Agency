import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, MapPin, Plus } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import PincodeModal from '../components/PincodeModal';
import QtyStepper from '../components/QtyStepper';
import { useCart } from '../context/CartContext';
import { apiError, GST_RATE, inr, marginPercent, round2, stockState, TONE_TEXT } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

function PriceRow({ label, value, emphasis = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-3.5 last:border-b-0">
      <dt className="text-[14px] text-ink-2">{label}</dt>
      <dd className={emphasis ? 'tnum text-[18px] font-semibold text-ink' : 'tnum text-[14px] font-medium text-ink'}>
        {value}
      </dd>
    </div>
  );
}

export default function MedicineDetail() {
  const { id } = useParams();
  const { items, add } = useCart();
  const [medicine, setMedicine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [qty, setQty] = useState(1);
  const [pinOpen, setPinOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setQty(1);
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotFound(false);
    api
      .get(`/medicines/${id}`)
      .then(({ data }) => {
        if (active) setMedicine(data.medicine);
      })
      .catch((err) => {
        if (!active) return;
        const parsed = apiError(err, 'This formulation could not be loaded.');
        if (parsed.status === 404 || parsed.status === 400) setNotFound(true);
        setError(parsed.message);
        setMedicine(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  if (loading) {
    return (
      <div className="container-x py-20" role="status" aria-live="polite">
        <p className="text-sm text-ink-3">Loading formulation…</p>
      </div>
    );
  }

  if (!medicine || error) {
    return (
      <div className="container-x py-20">
        <div className="mx-auto max-w-lg rounded-[4px] border border-line p-8 text-center">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
            {notFound ? 'Formulation not found' : 'Could not load this formulation'}
          </h1>
          <p className="mx-auto mt-2 max-w-[42ch] text-[14px] leading-relaxed text-ink-2">
            {notFound
              ? 'This medicine is no longer listed in the wholesale catalogue or the link is incomplete.'
              : error}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!notFound && (
              <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="btn btn-primary">
                Try again
              </button>
            )}
            <Link to="/catalog" className="btn btn-outline">
              Back to catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const inCart = items.find((i) => i.id === medicine.id);
  const stock = stockState(medicine.stock);
  const margin = marginPercent(medicine);
  const maxQty = Math.max(1, Number(medicine.stock) || 0);
  const rate = Number(medicine.wholesaleRate) || 0;
  const landed = round2(rate * (1 + GST_RATE / 100));
  const lineValue = round2(rate * qty);
  const lineGst = round2((lineValue * GST_RATE) / 100);
  const lineTotal = round2(lineValue + lineGst);
  const out = Number(medicine.stock) <= 0;

  return (
    <>
      <div className="border-b border-line bg-surface">
        <div className="container-x py-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
            <Link to="/catalog" className="transition-colors duration-150 hover:text-ink">
              Catalogue
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              to={`/catalog?category=${encodeURIComponent(medicine.category)}`}
              className="transition-colors duration-150 hover:text-ink"
            >
              {medicine.category}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink-2" aria-current="page">
              {medicine.brandName}
            </span>
          </nav>
        </div>
      </div>

      <div className="container-x py-10 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 xl:col-span-8">
            <p className="text-[13px] font-medium text-ink-2">
              {medicine.dosageForm} · {medicine.packSize}
            </p>
            <h1 className="mt-3 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[42px]">
              {medicine.brandName}
            </h1>
            <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-ink-2">{medicine.salt}</p>

            <dl className="mt-8 grid gap-5 border-y border-line py-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Manufacturer', medicine.manufacturer],
                ['Therapeutic category', medicine.category],
                ['Pack size', medicine.packSize],
                ['Batch number', medicine.batchNumber || 'Not specified'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[12px] text-ink-3">{label}</dt>
                  <dd className="mt-1 text-[14px] font-medium leading-snug text-ink">{value}</dd>
                </div>
              ))}
            </dl>

            <section className="mt-8 max-w-[68ch]">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">About this formulation</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
                {medicine.description || 'No description has been recorded for this formulation yet.'}
              </p>
              <p className="mt-4 text-[13px] leading-relaxed text-ink-3">
                Wholesale supply only to licensed businesses. Dispense against a valid prescription wherever the
                law requires it.
              </p>
            </section>

            <section className="mt-10">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">Wholesale pricing</h2>
              <dl className="mt-4 max-w-[560px] rounded-[4px] border border-line">
                <PriceRow label="Wholesale net rate (before GST)" value={inr(rate)} />
                <PriceRow label="Maximum retail price (MRP)" value={inr(medicine.mrp)} />
                <PriceRow label="Margin below MRP" value={margin > 0 ? `${margin}%` : 'Sold at MRP'} />
                <PriceRow label="GST on medicines" value={`${GST_RATE}%`} />
                <PriceRow label="Landed price per pack incl. GST" value={inr(landed)} emphasis />
              </dl>
            </section>
          </div>

          <aside className="lg:col-span-5 xl:col-span-4">
            <div className="rounded-[4px] border border-line-strong bg-bg p-6 lg:sticky lg:top-6">
              <p className={`text-[13px] font-medium ${TONE_TEXT[stock.tone]}`}>{stock.label}</p>
              <p className="mt-4 text-[12px] text-ink-3">Wholesale rate per {medicine.packSize}</p>
              <p className="tnum mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {inr(rate)}
              </p>
              <p className="mt-2 text-[13px] text-ink-2">
                Before {GST_RATE}% GST · <span className="tnum">{inr(landed)}</span> incl. GST per pack
              </p>

              <div className="mt-6 border-t border-line pt-5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[13px] font-medium text-ink-2">Quantity in packs</span>
                  <QtyStepper value={qty} min={1} max={maxQty} onChange={setQty} label="Quantity in packs" />
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <span className="text-[14px] text-ink-2">Line value incl. GST</span>
                  <span className="tnum text-[18px] font-semibold text-ink">{inr(lineTotal)}</span>
                </div>
                <p className="tnum mt-1 text-right text-[12px] text-ink-3">
                  {inr(lineValue)} + {inr(lineGst)} GST
                </p>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => add(medicine, qty)}
                  disabled={out}
                  className="btn btn-primary w-full"
                >
                  <Plus {...icon} />
                  {out ? 'Out of stock' : inCart ? `Add ${qty} more to cart` : 'Add to cart'}
                </button>
                {inCart && (
                  <Link to="/cart" className="btn btn-outline w-full">
                    View cart · {inCart.quantity} pack{inCart.quantity === 1 ? '' : 's'}
                    <ArrowRight {...icon} />
                  </Link>
                )}
              </div>

              {inCart && (
                <p className="mt-3 text-[13px] text-ink-3">
                  Currently in your cart:{' '}
                  <span className="tnum font-medium text-ink">{inCart.quantity}</span> pack
                  {inCart.quantity === 1 ? '' : 's'}. Stock on hand:{' '}
                  <span className="tnum font-medium text-ink">{medicine.stock}</span>.
                </p>
              )}

              <div className="mt-5 border-t border-line pt-5">
                <p className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-2">
                  <MapPin {...icon} className="mt-0.5 shrink-0 text-ink-3" />
                  <span>Delivery across active service districts — pincode by pincode.</span>
                </p>
                <button type="button" onClick={() => setPinOpen(true)} className="btn btn-outline btn-sm mt-3 w-full">
                  Check delivery pincode
                </button>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
                  You can build a cart now. Checkout asks you to sign in with an approved business account.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <PincodeModal open={pinOpen} onClose={() => setPinOpen(false)} />
    </>
  );
}
