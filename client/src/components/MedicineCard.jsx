import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { cx, inr, marginPercent, pad2, stockState, TONE_TEXT } from '../lib/format';
import QtyStepper from './QtyStepper';

/**
 * Catalogue card. The large index numeral and hairline rows carry the
 * "dispensary ledger" direction; colour is reserved for stock state.
 */
export default function MedicineCard({ medicine, index }) {
  const { items, add, setQty } = useCart();
  const inCart = items.find((i) => i.id === medicine.id);
  const stock = stockState(medicine.stock);
  const margin = marginPercent(medicine);
  const out = Number(medicine.stock) <= 0;

  return (
    <article className="flex h-full flex-col rounded-[4px] border border-line bg-bg transition-colors duration-150 hover:border-line-strong">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <span className="tnum text-[13px] font-semibold leading-none text-accent-ink">
          {index !== undefined ? pad2(index + 1) : '—'}
        </span>
        <span className="truncate text-[12px] font-medium text-ink-3">
          {medicine.dosageForm} · {medicine.packSize}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
        <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">
          <Link to={`/catalog/${medicine.id}`} className="transition-colors duration-150 hover:text-accent-ink">
            {medicine.brandName}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-2" title={medicine.salt}>
          {medicine.salt}
        </p>
        <p className="mt-2 truncate text-[12px] text-ink-3">
          {medicine.manufacturer} · {medicine.category}
        </p>

        <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3.5">
          <div>
            <p className="text-[12px] text-ink-3">Wholesale rate</p>
            <p className="tnum mt-1 text-[22px] font-semibold leading-none tracking-[-0.02em] text-ink">
              {inr(medicine.wholesaleRate)}
            </p>
          </div>
          <div className="text-right">
            <p className="tnum text-[12px] text-ink-3">MRP {inr(medicine.mrp)}</p>
            <p className="mt-1 text-[12px] text-ink-2">{margin > 0 ? `${margin}% below MRP` : 'At MRP'}</p>
          </div>
        </div>
        <p className="mt-2 text-[12px] text-ink-3">Before 12% GST</p>

        <div className="mt-auto pt-3.5">
          <p className={cx('mb-2.5 text-[13px] font-medium', TONE_TEXT[stock.tone])}>{stock.label}</p>
          {inCart ? (
            <div className="flex items-center justify-between gap-2">
              <QtyStepper
                value={inCart.quantity}
                max={medicine.stock}
                onChange={(value) => setQty(medicine.id, value)}
                label={`${medicine.brandName} quantity`}
              />
              <Link to="/cart" className="link text-[13px]">
                View cart
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => add(medicine, 1)}
              disabled={out}
              className="btn btn-outline w-full hover:border-accent hover:bg-accent hover:text-accent-fg"
            >
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
              {out ? 'Out of stock' : 'Add to cart'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
