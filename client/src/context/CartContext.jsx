import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GST_RATE, round2 } from '../lib/format';

const CartContext = createContext(null);
const CART_KEY = 'sma_cart_v1';

function sanitize(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((i) => i && typeof i.id === 'string' && Number.isFinite(Number(i.quantity)))
    .map((i) => ({ ...i, quantity: Math.max(1, Math.floor(Number(i.quantity))) }));
}

function loadCart() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(CART_KEY) || '[]'));
  } catch {
    return [];
  }
}

function snapshotOf(medicine, stock) {
  return {
    id: medicine.id,
    brandName: medicine.brandName,
    salt: medicine.salt,
    manufacturer: medicine.manufacturer,
    dosageForm: medicine.dosageForm,
    packSize: medicine.packSize,
    wholesaleRate: medicine.wholesaleRate,
    mrp: medicine.mrp,
    stock,
  };
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [notice, setNotice] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable — cart stays in memory for this session */
    }
  }, [items]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const dismissNotice = useCallback(() => {
    window.clearTimeout(timerRef.current);
    setNotice(null);
  }, []);

  const notify = useCallback((message, tone = 'info') => {
    window.clearTimeout(timerRef.current);
    setNotice({ message, tone, key: Date.now() });
    timerRef.current = window.setTimeout(() => setNotice(null), 4200);
  }, []);

  const add = useCallback(
    (medicine, qty = 1) => {
      const stock = Math.max(0, Math.floor(Number(medicine.stock) || 0));
      if (stock <= 0) {
        notify(`${medicine.brandName} is out of stock.`, 'danger');
        return false;
      }
      const existing = items.find((i) => i.id === medicine.id);
      const currentQty = existing?.quantity || 0;
      const wanted = currentQty + qty;
      const nextQty = Math.min(wanted, stock);
      if (nextQty === currentQty) {
        notify(`Only ${stock} pack${stock === 1 ? '' : 's'} of ${medicine.brandName} available — already at the stock limit.`, 'warn');
        return false;
      }
      const snapshot = snapshotOf(medicine, stock);
      setItems((prev) =>
        prev.some((i) => i.id === medicine.id)
          ? prev.map((i) => (i.id === medicine.id ? { ...snapshot, quantity: nextQty } : i))
          : [...prev, { ...snapshot, quantity: nextQty }]
      );
      if (wanted > stock) {
        notify(`Quantity capped at ${stock} pack${stock === 1 ? '' : 's'} — that is the stock on hand.`, 'warn');
      } else {
        notify(`${medicine.brandName} added to cart · ${nextQty} pack${nextQty === 1 ? '' : 's'} in cart.`, 'ok');
      }
      return true;
    },
    [items, notify]
  );

  const setQty = useCallback(
    (id, qty) => {
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== id) return i;
          const max = Math.max(1, Number(i.stock) || 1);
          const next = Math.min(Math.max(1, Math.floor(Number(qty) || 1)), max);
          return { ...i, quantity: next };
        })
      );
    },
    []
  );

  const remove = useCallback((id) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const replaceItems = useCallback((updater) => {
    setItems((prev) => sanitize(typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const derived = useMemo(() => {
    let subtotal = 0;
    let gstAmount = 0;
    const detailed = items.map((i) => {
      const lineTotal = round2(Number(i.wholesaleRate) * i.quantity);
      const lineGst = round2((lineTotal * GST_RATE) / 100);
      subtotal = round2(subtotal + lineTotal);
      gstAmount = round2(gstAmount + lineGst);
      return { ...i, lineTotal, lineGst };
    });
    return { detailed, subtotal, gstAmount, total: round2(subtotal + gstAmount), count: items.reduce((s, i) => s + i.quantity, 0) };
  }, [items]);

  const value = useMemo(
    () => ({
      items,
      detailedItems: derived.detailed,
      count: derived.count,
      subtotal: derived.subtotal,
      gstAmount: derived.gstAmount,
      total: derived.total,
      add,
      setQty,
      remove,
      clear,
      replaceItems,
      notice,
      notify,
      dismissNotice,
    }),
    [items, derived, add, setQty, remove, clear, replaceItems, notice, notify, dismissNotice]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
