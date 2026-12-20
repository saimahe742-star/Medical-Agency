import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShoppingCart, Trash2 } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import QtyStepper from '../components/QtyStepper';
import TextField from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiError, cx, GST_RATE, homeFor, inr, pad2, ROLE_LABEL } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };
const EMPTY_FORM = { pincode: '', contactName: '', phone: '', address: '', notes: '' };
const onlyDigits = (value) => value.replace(/\D/g, '');

export default function Cart() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { detailedItems, items, count, subtotal, gstAmount, total, setQty, remove, clear, replaceItems, notify } =
    useCart();

  const refreshedRef = useRef(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pinState, setPinState] = useState({ status: 'idle', message: '' });

  // Refresh stock and rates from the catalogue when the cart opens.
  useEffect(() => {
    if (refreshedRef.current) return undefined;
    refreshedRef.current = true;
    const current = items;
    if (current.length === 0) return undefined;

    let cancelled = false;
    (async () => {
      const results = await Promise.allSettled(current.map((line) => api.get(`/medicines/${line.id}`)));
      if (cancelled) return;

      const notes = [];
      const next = [];
      let refreshFailed = false;
      results.forEach((result, index) => {
        const line = current[index];
        if (result.status !== 'fulfilled') {
          // Only a 404 means the medicine is gone; keep the line on network or server errors.
          if (result.reason?.response?.status === 404) {
            notes.push(`${line.brandName} was removed because it is no longer in the catalogue.`);
          } else {
            refreshFailed = true;
            next.push(line);
          }
          return;
        }
        const med = result.value.data.medicine;
        if (Number(med.stock) <= 0) {
          notes.push(`${med.brandName} is out of stock and was removed from your cart.`);
          return;
        }
        let quantity = line.quantity;
        if (quantity > med.stock) {
          quantity = med.stock;
          notes.push(
            `${med.brandName} quantity adjusted to ${quantity} pack${quantity === 1 ? '' : 's'} — that is the stock on hand.`
          );
        }
        if (Number(med.wholesaleRate) !== Number(line.wholesaleRate)) {
          notes.push(`${med.brandName} wholesale rate is now ${inr(med.wholesaleRate)} per pack.`);
        }
        next.push({
          ...line,
          salt: med.salt,
          manufacturer: med.manufacturer,
          dosageForm: med.dosageForm,
          packSize: med.packSize,
          wholesaleRate: med.wholesaleRate,
          mrp: med.mrp,
          stock: med.stock,
          quantity,
        });
      });

      replaceItems(next);
      if (refreshFailed) {
        notes.push('Some cart items could not be refreshed right now. Check that the server is running and reopen the cart.');
      }
      if (notes.length > 0) notify(notes.join(' '), refreshFailed ? 'danger' : 'warn');
    })();

    return () => {
      cancelled = true;
    };
    // Run once when the page mounts; `items` is read from the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pre-fill delivery details for a signed-in business client.
  useEffect(() => {
    if (!user || user.role !== 'client') return;
    setForm((current) => ({
      pincode: current.pincode || user.pincode || '',
      contactName: current.contactName || user.name || '',
      phone: current.phone || user.phone || '',
      address: current.address || user.address || '',
      notes: current.notes || '',
    }));
  }, [user]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
    if (key === 'pincode') setPinState({ status: 'idle', message: '' });
  };

  const checkPincode = async () => {
    if (!/^\d{6}$/.test(form.pincode)) {
      setPinState({ status: 'bad', message: 'Enter a 6-digit pincode first.' });
      return;
    }
    setPinState({ status: 'checking', message: 'Checking pincode…' });
    try {
      const { data } = await api.get('/service-areas/check', { params: { pincode: form.pincode } });
      if (data.serviceable) {
        const note = data.area?.note ? ` Route: ${data.area.note}.` : '';
        setPinState({ status: 'ok', message: `${data.message}${note}` });
      } else {
        setPinState({ status: 'bad', message: data.message });
      }
    } catch (error) {
      setPinState({ status: 'bad', message: apiError(error, 'Could not check this pincode.').message });
    }
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    if (!/^\d{6}$/.test(form.pincode)) nextErrors.pincode = 'Enter a valid 6-digit delivery pincode.';
    if (!form.contactName.trim()) nextErrors.contactName = 'Enter the contact person for delivery.';
    if (!/^[0-9+\-\s]{10,15}$/.test(form.phone.trim())) nextErrors.phone = 'Enter a contact phone number (10–15 digits).';
    if (form.address.trim().length < 8) nextErrors.address = 'Enter the full delivery address.';
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/orders', {
        items: items.map((line) => ({ medicineId: line.id, quantity: line.quantity })),
        delivery: {
          pincode: form.pincode,
          contactName: form.contactName.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          notes: form.notes.trim(),
        },
      });
      clear();
      notify(`Order ${data.order.reference} placed. The wholesale desk will confirm it shortly.`, 'ok');
      navigate(`/orders/confirmation/${data.order.reference}`, { state: { justPlaced: true } });
    } catch (error) {
      const parsed = apiError(error, 'The order could not be placed. Please try again.');
      setFormError(parsed.message);
      if (Object.keys(parsed.errors).length > 0) setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container-x py-12 lg:py-16">
        <p className="text-[13px] font-medium text-ink-2">Wholesale order</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
          Cart &amp; checkout
        </h1>
        <div className="mt-8 max-w-2xl rounded-[4px] border border-line p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-[3px] bg-accent-soft text-accent-ink">
            <ShoppingCart {...icon} />
          </span>
          <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-ink">Your cart is empty.</h2>
          <p className="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
            Browse the wholesale catalogue and add formulations by the pack. Wholesale rates are shown before 12%
            GST, and stock is read live from inventory.
          </p>
          <Link to="/catalog" className="btn btn-primary mt-6">
            Browse medicines
            <ArrowRight {...icon} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-x py-10 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-[13px] font-medium text-ink-2">Wholesale order</p>
          <h1 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
            Cart &amp; checkout
          </h1>
        </div>
        <p className="tnum text-[14px] text-ink-2">
          {count} pack{count === 1 ? '' : 's'} across {items.length} line{items.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Cart lines */}
        <section className="lg:col-span-7" aria-label="Cart items">
          <div className="border-t border-ink">
            {detailedItems.map((line, index) => (
              <div
                key={line.id}
                className="grid gap-4 border-b border-line py-5 sm:grid-cols-12 sm:items-center sm:gap-3"
              >
                <div className="min-w-0 sm:col-span-6">
                  <div className="flex gap-3">
                    <span className="tnum pt-0.5 text-[13px] font-semibold text-accent-ink">{pad2(index + 1)}</span>
                    <div className="min-w-0">
                      <Link
                        to={`/catalog/${line.id}`}
                        className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink transition-colors duration-150 hover:text-accent-ink"
                      >
                        {line.brandName}
                      </Link>
                      <p className="mt-1 line-clamp-1 text-[13px] text-ink-2" title={line.salt}>
                        {line.salt}
                      </p>
                      <p className="mt-1 text-[12px] text-ink-3">
                        {line.dosageForm} · {line.packSize} · <span className="tnum">{inr(line.wholesaleRate)}</span>{' '}
                        per pack
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pl-8 sm:col-span-6 sm:pl-0">
                  <QtyStepper
                    value={line.quantity}
                    min={1}
                    max={Math.max(1, line.stock)}
                    onChange={(value) => setQty(line.id, value)}
                    label={`${line.brandName} quantity`}
                  />
                  <div className="text-right">
                    <p className="tnum text-[16px] font-semibold text-ink">{inr(line.lineTotal)}</p>
                    <p className="tnum mt-0.5 text-[12px] text-ink-3">+ {inr(line.lineGst)} GST</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      remove(line.id);
                      notify(`${line.brandName} removed from cart.`);
                    }}
                    className="btn btn-quiet h-9 w-9 shrink-0 px-0 text-ink-3 hover:text-danger"
                    aria-label={`Remove ${line.brandName} from cart`}
                    title="Remove from cart"
                  >
                    <Trash2 {...icon} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 text-[14px] font-medium text-accent-ink underline-offset-[3px] hover:underline"
            >
              <ArrowLeft {...icon} />
              Continue shopping
            </Link>
            <button
              type="button"
              onClick={() => {
                clear();
                setFormError('');
                setErrors({});
                notify('Cart cleared.', 'info');
              }}
              className="btn btn-quiet btn-sm text-ink-3"
            >
              Clear cart
            </button>
          </div>

          <p className="mt-4 max-w-[62ch] text-[13px] leading-relaxed text-ink-3">
            Stock is not reserved until the wholesale desk confirms your order. If stock runs short before
            confirmation, the desk will contact you on the number provided.
          </p>
        </section>

        {/* Summary + checkout */}
        <aside className="space-y-6 lg:col-span-5" aria-label="Order summary and delivery">
          <div className="rounded-[4px] border border-line-strong bg-bg">
            <h2 className="border-b border-line px-5 py-4 text-[16px] font-semibold tracking-[-0.01em] text-ink">
              Order summary
            </h2>
            <dl className="space-y-3 px-5 py-4 text-[14px]">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-2">
                  Subtotal ({count} pack{count === 1 ? '' : 's'})
                </dt>
                <dd className="tnum font-medium text-ink">{inr(subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-2">GST at {GST_RATE}%</dt>
                <dd className="tnum font-medium text-ink">{inr(gstAmount)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-ink pt-3">
                <dt className="font-medium text-ink">Net order value</dt>
                <dd className="tnum text-[24px] font-semibold tracking-[-0.02em] text-ink">{inr(total)}</dd>
              </div>
            </dl>
            <p className="border-t border-line px-5 py-3 text-[12px] leading-relaxed text-ink-3">
              GST is computed per line at {GST_RATE}%. The final GST tax invoice is issued when the desk confirms
              the order.
            </p>
          </div>

          {!user && (
            <div className="rounded-[4px] border border-line-strong bg-bg p-5">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Sign in to place this order</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
                Wholesale ordering is open to approved business accounts. Your cart is saved on this device while
                you sign in.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/login" state={{ from: '/cart' }} className="btn btn-primary">
                  Sign in
                  <ArrowRight {...icon} />
                </Link>
                <Link to="/register" className="btn btn-outline">
                  Register business
                </Link>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-ink-3">
                New registrations are verified by an administrator before checkout opens.
              </p>
            </div>
          )}

          {user && user.role !== 'client' && (
            <div className="rounded-[4px] border border-line-strong bg-bg p-5">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Client account required</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
                You are signed in as {ROLE_LABEL[user.role] || user.role}. Wholesale orders can only be placed from
                an approved business client account.
              </p>
              <Link to={homeFor(user)} className="btn btn-outline mt-5">
                {user.role === 'client' ? 'Go to catalogue' : 'Back to control hub'}
              </Link>
            </div>
          )}

          {user && user.role === 'client' && (
            <form onSubmit={placeOrder} noValidate className="rounded-[4px] border border-line-strong bg-bg">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Delivery details</h2>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  Ordering as {user.businessName || user.name}. You can adjust the delivery address below.
                </p>
              </div>

              <div className="space-y-5 px-5 py-5">
                {formError && <Alert tone="danger">{formError}</Alert>}

                <div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
                    <TextField
                      id="delivery-pincode"
                      label="Delivery pincode"
                      required
                      value={form.pincode}
                      onChange={(event) => update('pincode', onlyDigits(event.target.value).slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="6 digits"
                      maxLength={6}
                      error={errors.pincode}
                      className="tnum"
                    />
                    <button
                      type="button"
                      onClick={checkPincode}
                      disabled={pinState.status === 'checking'}
                      className="btn btn-outline h-10 sm:mt-[26px]"
                    >
                      {pinState.status === 'checking' ? 'Checking…' : 'Check pincode'}
                    </button>
                  </div>
                  {pinState.status === 'ok' && (
                    <p className="mt-2 text-[13px] leading-snug text-ok" role="status">
                      {pinState.message}
                    </p>
                  )}
                  {pinState.status === 'bad' && (
                    <p className="mt-2 text-[13px] leading-snug text-danger" role="status">
                      {pinState.message}
                    </p>
                  )}
                  {pinState.status === 'idle' && (
                    <p className="hint">Delivery is available only inside active service pincodes.</p>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    id="delivery-contact"
                    label="Contact person"
                    required
                    value={form.contactName}
                    onChange={(event) => update('contactName', event.target.value)}
                    autoComplete="name"
                    placeholder="Name at the delivery point"
                    error={errors.contactName}
                  />
                  <TextField
                    id="delivery-phone"
                    label="Contact phone"
                    required
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value.replace(/[^\d+\-\s]/g, '').slice(0, 15))}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    error={errors.phone}
                    className="tnum"
                  />
                </div>

                <TextField
                  id="delivery-address"
                  as="textarea"
                  rows={3}
                  label="Full delivery address"
                  required
                  value={form.address}
                  onChange={(event) => update('address', event.target.value)}
                  autoComplete="street-address"
                  placeholder="Shop or hospital name, street, landmark, town"
                  error={errors.address}
                />

                <TextField
                  id="delivery-notes"
                  as="textarea"
                  rows={2}
                  label="Delivery notes (optional)"
                  value={form.notes}
                  onChange={(event) => update('notes', event.target.value)}
                  placeholder="Landmark, preferred delivery window or packing instructions"
                />

                <button type="submit" className="btn btn-primary btn-lg w-full" disabled={submitting}>
                  {submitting ? 'Placing order…' : `Place wholesale order · ${inr(total)}`}
                </button>
                <p className={cx('text-center text-[12px] leading-relaxed text-ink-3')}>
                  Placing the order confirms the delivery details above. Your GSTIN and drug licence on file are used
                  for the invoice.
                </p>
              </div>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
