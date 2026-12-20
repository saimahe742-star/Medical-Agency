import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Clock,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
  UserPlus,
} from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import MedicineCard from '../components/MedicineCard';
import PincodeModal from '../components/PincodeModal';
import { useAuth } from '../context/AuthContext';
import { apiError, cx, homeFor, pad2 } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const STEPS = [
  {
    icon: UserPlus,
    title: 'Register your business',
    text: 'Create a B2B account with your GSTIN, drug licence and delivery pincode.',
  },
  {
    icon: ShieldCheck,
    title: 'Licences are verified',
    text: 'An administrator checks your details and approves the account before ordering opens.',
  },
  {
    icon: PackageCheck,
    title: 'Order at wholesale rates',
    text: 'Search live stock, fill your cart and receive a GST tax invoice on confirmation.',
  },
  {
    icon: Truck,
    title: 'Track every dispatch',
    text: 'Each status change is timestamped from confirmation through to delivery.',
  },
];

const CREDENTIALS = [
  ['Registered agency', 'Sakthimurugan Medical Agency, Erode'],
  ['Wholesale office', '50, 1st Floor, Kamaraj Street, Erode, Tamil Nadu – 638001'],
  ['Drug licence', 'Wholesale distribution under Form 20B & Form 21B'],
  ['Invoicing', 'GST tax invoice on every confirmed order · 12% GST on medicines'],
  ['Wholesale desk', 'Open 9:00 AM – 9:00 PM · 9994446994 / 9865730150'],
  ['Delivery districts', ''],
];

/** Signature element of the home page: a hairline ledger of the delivery districts. */
function DispatchLedger({ areas, loading, totalPins, activeCount }) {
  return (
    <div className="overflow-hidden rounded-[4px] border border-line-strong bg-bg">
      <div className="flex items-center justify-between gap-4 bg-nav-bg px-5 py-4 text-nav-ink">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Dispatch ledger</h2>
        <p className="tnum text-[12px] text-nav-muted">
          {loading ? 'Loading…' : `${activeCount} active · ${totalPins} pincodes`}
        </p>
      </div>

      <div className="hidden grid-cols-[2rem_1fr_auto] gap-3 border-b border-line bg-surface px-5 py-2.5 text-[12px] font-medium text-ink-3 sm:grid">
        <span>No.</span>
        <span>District &amp; route</span>
        <span className="text-right">Pincodes</span>
      </div>

      {loading ? (
        <div className="space-y-3 px-5 py-5" role="status" aria-label="Loading dispatch ledger">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 rounded-[3px] bg-surface" />
          ))}
        </div>
      ) : areas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-3">Service regions have not been configured yet.</p>
      ) : (
        <ul>
          {areas.map((area, index) => {
            const activePins = area.pincodes.filter((p) => p.active);
            return (
              <li
                key={area.id}
                className="grid grid-cols-[2rem_1fr_auto] items-start gap-3 border-b border-line px-5 py-3.5 last:border-b-0"
              >
                <span className="tnum pt-0.5 text-[13px] font-semibold text-accent-ink">{pad2(index + 1)}</span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-medium leading-tight text-ink">
                    {area.name}
                    <span className="text-[12px] font-normal text-ink-3">{area.code}</span>
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-ink-2">
                    {area.active ? area.note || 'Local delivery route' : 'Region paused by the wholesale desk'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tnum text-[15px] font-medium leading-tight text-ink">
                    {area.active ? activePins.length : '—'}
                  </p>
                  <p className={cx('mt-1 text-[12px]', area.active ? 'text-ink-3' : 'text-warn')}>
                    {area.active ? (activePins.length === 1 ? 'pincode' : 'pincodes') : 'Paused'}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid gap-3 border-t border-line-strong bg-surface px-5 py-4 sm:grid-cols-[1fr_auto]">
        <div>
          <p className="text-[12px] text-ink-3">Registered wholesale office</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
            50, 1st Floor, Kamaraj Street, Erode, Tamil Nadu – 638001
          </p>
        </div>
        <div className="text-[13px] sm:text-right">
          <a href="tel:+919994446994" className="tnum block font-medium text-ink transition-colors duration-150 hover:text-accent-ink">
            9994446994
          </a>
          <a href="tel:+919865730150" className="tnum block font-medium text-ink transition-colors duration-150 hover:text-accent-ink">
            9865730150
          </a>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([api.get('/medicines'), api.get('/service-areas')])
      .then(([medRes, areaRes]) => {
        if (cancelled) return;
        setMedicines(medRes.data.items || []);
        setAreas(areaRes.data.areas || []);
      })
      .catch((err) => {
        if (!cancelled) setError(apiError(err, 'The catalogue could not be loaded.').message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const view = useMemo(() => {
    const inStock = medicines.filter((m) => Number(m.stock) > 0);
    const activeAreas = areas.filter((a) => a.active);
    const pinCount = activeAreas.reduce((sum, a) => sum + a.pincodes.filter((p) => p.active).length, 0);
    const categoryMap = new Map();
    inStock.forEach((m) => categoryMap.set(m.category, (categoryMap.get(m.category) || 0) + 1));
    return {
      inStock,
      activeAreas,
      pinCount,
      categoryList: [...categoryMap.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    };
  }, [medicines, areas]);

  const onSearch = (event) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/catalog?search=${encodeURIComponent(q)}` : '/catalog');
  };

  const credentials = CREDENTIALS.map(([label, value]) =>
    label === 'Delivery districts'
      ? [
          label,
          view.activeAreas.length
            ? `${view.activeAreas.map((area) => area.name).join(', ')} — active pincodes only`
            : 'No delivery districts are active right now',
        ]
      : [label, value]
  );

  const stats = [
    [loading ? '—' : pad2(view.inStock.length), 'Formulations in stock'],
    [loading ? '—' : view.activeAreas.length, 'Active service districts'],
    [loading ? '—' : view.pinCount, 'Delivery pincodes'],
    ['12%', 'GST on every invoice'],
  ];

  return (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* Hero                                                             */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="container-x grid gap-12 py-12 lg:grid-cols-12 lg:gap-10 lg:py-16">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2.5 text-[13px] font-medium text-ink-2">
              <span className="h-2 w-2 shrink-0 bg-accent" aria-hidden="true" />
              Sakthimurugan Medical Agency · Erode
            </p>
            <h1 className="mt-5 max-w-[15ch] text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[52px] lg:text-[58px]">
              Your trusted <span className="text-accent-ink">wholesale medicine</span> partner.
            </h1>
            <p className="mt-6 max-w-[56ch] text-[16px] leading-relaxed text-ink-2 sm:text-[17px]">
              Registered pharmacies, medical shops and licensed business buyers order stock at wholesale rates,
              confirm delivery pincodes before ordering and follow every dispatch from confirmation to delivery.
            </p>

            <form
              onSubmit={onSearch}
              role="search"
              className="mt-7 flex max-w-[560px] items-center rounded-[3px] border border-line-strong bg-bg p-1 focus-within:border-accent"
            >
              <label htmlFor="hero-search" className="sr-only">
                Search medicines by brand, salt or manufacturer
              </label>
              <Search {...icon} className="ml-2.5 shrink-0 text-ink-3" />
              <input
                id="hero-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search brand, salt, manufacturer or category"
                className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
              />
              <button type="submit" className="btn btn-primary h-10 shrink-0 px-4 sm:px-5">
                Find medicines
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link to="/catalog" className="btn btn-primary h-11 px-5">
                Browse medicines
                <ArrowRight {...icon} />
              </Link>
              <button type="button" onClick={() => setPinOpen(true)} className="btn btn-outline h-11 px-5">
                <MapPin {...icon} />
                Check delivery pincode
              </button>
              <Link
                to={user ? homeFor(user) : '/register'}
                className="inline-flex h-11 items-center gap-2 px-1 text-[14px] font-medium text-accent-ink underline-offset-[3px] hover:underline"
              >
                <Building2 {...icon} />
                {user ? (user.role === 'client' ? 'Go to catalogue' : 'Open control hub') : 'Register as business client'}
              </Link>
            </div>

            {error && (
              <Alert tone="danger" className="mt-6 max-w-[560px]">
                {error}{' '}
                <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-medium underline underline-offset-2">
                  Try again
                </button>
              </Alert>
            )}

            <div className="mt-10 grid max-w-[620px] grid-cols-2 gap-x-6 gap-y-6 border-t border-line pt-6 sm:grid-cols-4">
              {stats.map(([value, label]) => (
                <div key={label}>
                  <p className="tnum text-[28px] font-semibold leading-none tracking-[-0.025em] text-ink">{value}</p>
                  <p className="mt-2 text-[13px] leading-snug text-ink-3">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <DispatchLedger
              areas={areas}
              loading={loading}
              totalPins={view.pinCount}
              activeCount={view.activeAreas.length}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* How ordering works                                               */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="container-x grid gap-10 py-14 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-4">
            <p className="eyebrow">
              <span className="eyebrow-index">01</span>
              <span className="eyebrow-rule" aria-hidden="true" />
              <span>How ordering works</span>
            </p>
            <h2 className="mt-4 max-w-[14ch] text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[34px]">
              Four recorded steps from sign-up to delivery.
            </h2>
            <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-ink-2">
              No phone-order guesswork. Every account, stock movement and dispatch is written against an order
              reference you can look up at any time.
            </p>
          </div>

          <ol className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-span-8">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="border-t border-line-strong pt-5">
                  <div className="flex items-center justify-between">
                    <span className="tnum text-[13px] font-semibold text-accent-ink">{pad2(index + 1)}</span>
                    <Icon {...icon} className="text-ink-3" />
                  </div>
                  <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-ink">{step.title}</h3>
                  <p className="mt-2 max-w-[42ch] text-[14px] leading-relaxed text-ink-2">{step.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Catalogue preview                                                */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-b border-line bg-surface">
        <div className="container-x py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-index">02</span>
                <span className="eyebrow-rule" aria-hidden="true" />
                <span>Catalogue</span>
              </p>
              <h2 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[34px]">
                Formulations in stock now.
              </h2>
              <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
                Wholesale net rates before GST, with stock read live from the agency&rsquo;s inventory.
              </p>
            </div>
            <Link to="/catalog" className="link inline-flex items-center gap-2 text-[14px]">
              View the full catalogue
              <ArrowRight {...icon} />
            </Link>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading featured medicines">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[300px] rounded-[4px] border border-line bg-bg" />
              ))}
            </div>
          ) : (
            !error && (
              <>
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {view.inStock.slice(0, 4).map((medicine, index) => (
                    <MedicineCard key={medicine.id} medicine={medicine} index={index} />
                  ))}
                </div>
                {view.inStock.length === 0 && (
                  <p className="mt-8 text-sm text-ink-3">No formulations are in stock right now. Please check back later.</p>
                )}
              </>
            )
          )}

          {view.categoryList.length > 0 && (
            <div className="mt-10 border-t border-line pt-6">
              <p className="text-[13px] font-medium text-ink-2">Browse by therapeutic category</p>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2.5">
                {view.categoryList.map(([category, count]) => (
                  <li key={category}>
                    <Link
                      to={`/catalog?category=${encodeURIComponent(category)}`}
                      className="inline-flex items-baseline gap-1.5 text-[14px] text-ink-2 underline-offset-[3px] transition-colors duration-150 hover:text-accent-ink hover:underline"
                    >
                      {category}
                      <span className="tnum text-[12px] text-ink-3">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Service regions                                                  */}
      {/* ---------------------------------------------------------------- */}
      <section id="regions" className="scroll-mt-4 border-b border-line">
        <div className="container-x py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-index">03</span>
                <span className="eyebrow-rule" aria-hidden="true" />
                <span>Service regions &amp; PIN codes</span>
              </p>
              <h2 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[34px]">
                Where we deliver.
              </h2>
              <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">
                Delivery is enabled pincode by pincode. Checkout accepts an order only when its delivery pincode
                sits in an active region listed below.
              </p>
            </div>
            <button type="button" onClick={() => setPinOpen(true)} className="btn btn-outline h-10">
              <MapPin {...icon} />
              Check your pincode
            </button>
          </div>

          <div className="mt-8 border-t border-ink">
            <div className="hidden gap-4 border-b border-line py-2.5 text-[12px] font-medium text-ink-3 md:grid md:grid-cols-12">
              <span className="md:col-span-1">No.</span>
              <span className="md:col-span-3">District</span>
              <span className="md:col-span-6">Active delivery pincodes</span>
              <span className="text-right md:col-span-2">Coverage</span>
            </div>

            {loading && <p className="py-8 text-sm text-ink-3">Loading service regions…</p>}
            {!loading && areas.length === 0 && (
              <p className="py-8 text-sm text-ink-3">No service regions have been configured yet.</p>
            )}

            {!loading &&
              areas.map((area, index) => {
                const activePins = area.pincodes.filter((p) => p.active);
                return (
                  <div key={area.id} className="grid gap-3 border-b border-line py-6 md:grid-cols-12 md:gap-4">
                    <span className="tnum text-[13px] font-semibold text-accent-ink md:col-span-1 md:pt-1">
                      {pad2(index + 1)}
                    </span>
                    <div className="md:col-span-3">
                      <h3 className="text-[18px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                        {area.name}
                        <span className="ml-1.5 text-[12px] font-normal text-ink-3">{area.code}</span>
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                        {area.note || 'Local wholesale route'}
                      </p>
                    </div>
                    <div className="md:col-span-6">
                      {activePins.length > 0 ? (
                        <ul className="flex flex-wrap gap-1.5" aria-label={`Active pincodes in ${area.name}`}>
                          {activePins.map((p) => (
                            <li
                              key={p.code}
                              className="tnum rounded-[3px] border border-line bg-surface px-2 py-1 text-[13px] leading-none text-ink-2"
                            >
                              {p.code}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[14px] text-ink-3">
                          No pincodes are switched on{area.active ? ' yet' : ' — the region is paused'}.
                        </p>
                      )}
                    </div>
                    <div className="text-[14px] text-ink-2 md:col-span-2 md:text-right">
                      <p className="tnum font-medium text-ink">
                        {activePins.length}{' '}
                        <span className="font-normal text-ink-3">of {area.pincodes.length} pincodes</span>
                      </p>
                      <p className={cx('mt-1 text-[13px]', area.active ? 'text-ink-3' : 'text-warn')}>
                        {!area.active
                          ? 'Paused by the agency'
                          : activePins.length > 0
                            ? 'Accepting orders'
                            : 'No active pincodes'}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Credentials                                                      */}
      {/* ---------------------------------------------------------------- */}
      <section id="credentials" className="scroll-mt-4 border-b border-line">
        <div className="container-x grid gap-10 py-14 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="lg:col-span-7">
            <p className="eyebrow">
              <span className="eyebrow-index">04</span>
              <span className="eyebrow-rule" aria-hidden="true" />
              <span>Business credentials &amp; contact</span>
            </p>
            <h2 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[34px]">
              A licensed wholesale desk you can call.
            </h2>
            <dl className="mt-8 border-t border-ink">
              {credentials.map(([label, value]) => (
                <div key={label} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[190px_1fr] sm:gap-6">
                  <dt className="text-[13px] text-ink-3">{label}</dt>
                  <dd className="text-[15px] leading-relaxed text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[4px] border border-line-strong bg-surface p-6 sm:p-7">
              <p className="text-[13px] font-medium text-ink-2">Talk to the wholesale desk</p>
              <div className="mt-4 space-y-2">
                <a
                  href="tel:+919994446994"
                  className="tnum block text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink transition-colors duration-150 hover:text-accent-ink"
                >
                  9994446994
                </a>
                <a
                  href="tel:+919865730150"
                  className="tnum block text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink transition-colors duration-150 hover:text-accent-ink"
                >
                  9865730150
                </a>
              </div>
              <div className="mt-6 space-y-3 border-t border-line pt-5 text-[14px] text-ink-2">
                <p className="flex items-start gap-2.5">
                  <MapPin {...icon} className="mt-0.5 shrink-0 text-ink-3" />
                  <span>
                    50, 1st Floor, Kamaraj Street,
                    <br />
                    Erode, Tamil Nadu – 638001
                  </span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock {...icon} className="mt-0.5 shrink-0 text-ink-3" />
                  <span>Wholesale desk hours: 9:00 AM – 9:00 PM</span>
                </p>
              </div>
              <p className="mt-5 text-[13px] leading-relaxed text-ink-3">
                Portal orders are confirmed by the desk during wholesale hours. For urgent stock queries, call
                before placing the order.
              </p>
              <Link
                to={user?.role === 'client' ? '/catalog' : user ? '/admin' : '/register'}
                className="btn btn-primary mt-6 w-full"
              >
                {user?.role === 'client'
                  ? 'Browse the catalogue'
                  : user
                    ? 'Open the control hub'
                    : 'Register as a business client'}
                <ArrowRight {...icon} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Closing call to action                                           */}
      {/* ---------------------------------------------------------------- */}
      <section className="bg-nav-bg text-nav-ink">
        <div className="container-x grid items-center gap-8 py-14 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h2 className="max-w-[22ch] text-[28px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[34px]">
              Ordering for a pharmacy or medical shop?
            </h2>
            <p className="mt-4 max-w-[62ch] text-[15px] leading-relaxed text-nav-muted">
              Create a business account with your GSTIN and drug licence. Once an administrator verifies the
              details, wholesale rates, checkout and GST invoices open up.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            {user ? (
              <Link to={homeFor(user)} className="btn btn-primary btn-lg">
                {user.role === 'client' ? 'Go to catalogue' : 'Open control hub'}
                <ArrowRight {...icon} />
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Register as business client
                </Link>
                <Link
                  to="/login"
                  className="btn btn-outline btn-lg border-nav-line bg-transparent text-nav-ink hover:border-nav-ink hover:bg-nav-line"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <PincodeModal open={pinOpen} onClose={() => setPinOpen(false)} />
    </>
  );
}
