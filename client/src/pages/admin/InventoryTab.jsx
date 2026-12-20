import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import MedicineModal from './MedicineModal';
import { apiError, cx, inr, LOW_STOCK_THRESHOLD, marginPercent, TONE_BADGE, TONE_TEXT } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const STOCK_FILTERS = [
  ['all', 'All formulations'],
  ['low', `Low stock (≤ ${LOW_STOCK_THRESHOLD})`],
  ['out', 'Out of stock'],
];

const SORTS = [
  ['stockAsc', 'Lowest stock first'],
  ['name', 'Name A–Z'],
  ['valueDesc', 'Stock value: high to low'],
  ['rateDesc', 'Wholesale rate: high to low'],
];

function stockBadge(med) {
  const stock = Number(med.stock) || 0;
  if (stock <= 0) return { tone: 'danger', text: 'Out of stock' };
  if (stock <= LOW_STOCK_THRESHOLD) return { tone: 'warn', text: `${stock} packs · low` };
  return { tone: 'ok', text: `${stock} packs` };
}

export default function InventoryTab({ initialStockFilter = 'all', onChanged }) {
  const [medicines, setMedicines] = useState([]);
  const [facets, setFacets] = useState({ categories: [], dosageForms: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState(() => {
    // Set when "Update stock" is clicked from the overview: land on that medicine.
    try {
      const focus = window.sessionStorage.getItem('sma_inventory_focus');
      if (focus) {
        window.sessionStorage.removeItem('sma_inventory_focus');
        return focus;
      }
    } catch {
      /* storage may be unavailable */
    }
    return '';
  });
  const [stockFilter, setStockFilter] = useState(initialStockFilter);
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('stockAsc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (STOCK_FILTERS.some(([key]) => key === initialStockFilter)) setStockFilter(initialStockFilter);
  }, [initialStockFilter]);

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/medicines', { signal });
      setMedicines(data.items || []);
      setFacets(data.facets || { categories: [], dosageForms: [] });
    } catch (err) {
      if (err?.code === 'ERR_CANCELED') return;
      setError(apiError(err, 'Medicine inventory could not be loaded.').message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  const stats = useMemo(() => {
    const low = medicines.filter((m) => Number(m.stock) > 0 && Number(m.stock) <= LOW_STOCK_THRESHOLD).length;
    const out = medicines.filter((m) => Number(m.stock) <= 0).length;
    const value = medicines.reduce((sum, m) => sum + Number(m.stock) * Number(m.wholesaleRate), 0);
    return { total: medicines.length, low, out, value };
  }, [medicines]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = medicines.filter((med) => {
      const stock = Number(med.stock) || 0;
      if (stockFilter === 'low' && !(stock > 0 && stock <= LOW_STOCK_THRESHOLD)) return false;
      if (stockFilter === 'out' && stock > 0) return false;
      if (category && med.category !== category) return false;
      if (!q) return true;
      return [med.brandName, med.salt, med.manufacturer, med.category, med.dosageForm, med.batchNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    const value = (med) => Number(med.stock) * Number(med.wholesaleRate);
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.brandName.localeCompare(b.brandName);
      if (sort === 'valueDesc') return value(b) - value(a);
      if (sort === 'rateDesc') return Number(b.wholesaleRate) - Number(a.wholesaleRate);
      return Number(a.stock) - Number(b.stock) || a.brandName.localeCompare(b.brandName);
    });
  }, [medicines, search, stockFilter, category, sort]);

  const openAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (medicine) => {
    setEditing(medicine);
    setModalOpen(true);
  };

  const handleSaved = (medicine, wasEdit) => {
    setMedicines((current) =>
      wasEdit ? current.map((item) => (item.id === medicine.id ? medicine : item)) : [medicine, ...current]
    );
    setModalOpen(false);
    setEditing(null);
    setNotice({
      tone: 'ok',
      message: wasEdit
        ? `${medicine.brandName} updated. Storefront prices and stock reflect the change.`
        : `${medicine.brandName} added to the catalogue with ${medicine.stock} packs in stock.`,
    });
    onChanged?.();
  };

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await api.delete(`/medicines/${deleting.id}`);
      setMedicines((current) => current.filter((item) => item.id !== deleting.id));
      setNotice({ tone: 'info', message: `${deleting.brandName} was removed from the catalogue.` });
      setDeleting(null);
      onChanged?.();
    } catch (err) {
      setDeleteError(apiError(err, 'The medicine could not be removed.').message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStockFilter('all');
    setCategory('');
    setSort('stockAsc');
  };

  const filtersActive = search.trim() !== '' || stockFilter !== 'all' || category !== '' || sort !== 'stockAsc';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Medicine inventory</h2>
          <p className="mt-1 max-w-[72ch] text-[14px] leading-relaxed text-ink-2">
            Add formulations, adjust wholesale rates, MRP and stock on hand. The storefront reads this inventory
            live — anything at or below {LOW_STOCK_THRESHOLD} packs is flagged as low stock.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            Refresh stock
          </button>
          <button type="button" onClick={openAdd} className="btn btn-primary btn-sm">
            <Plus {...icon} />
            Add medicine
          </button>
        </div>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-5">
          {notice.message}
        </Alert>
      )}

      {/* Real inventory figures */}
      <dl className="mt-6 grid gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Formulations listed', stats.total, 'text-ink'],
          ['Low stock', stats.low, stats.low > 0 ? 'text-warn' : 'text-ink'],
          ['Out of stock', stats.out, stats.out > 0 ? 'text-danger' : 'text-ink'],
          ['Stock value at wholesale rates', inr(stats.value), 'text-ink'],
        ].map(([label, value, tone]) => (
          <div key={label} className="bg-bg px-5 py-4">
            <dt className="text-[13px] text-ink-3">{label}</dt>
            <dd className={cx('tnum mt-2 text-[26px] font-semibold leading-none tracking-[-0.025em]', tone)}>{value}</dd>
          </div>
        ))}
      </dl>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[4px] border border-line bg-surface p-3.5">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="inventory-search" className="sr-only">
            Search inventory
          </label>
          <Search {...icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            id="inventory-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Brand, salt, manufacturer or batch"
            className="input h-9 bg-bg pl-10 text-[13px]"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stock level filter">
          {STOCK_FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStockFilter(key)}
              aria-pressed={stockFilter === key}
              className={cx(
                'inline-flex h-9 items-center gap-2 rounded-[3px] border px-3 text-[13px] font-medium transition-colors duration-150',
                stockFilter === key
                  ? 'border-ink bg-ink text-bg'
                  : 'border-line-strong bg-bg text-ink-2 hover:border-ink hover:text-ink'
              )}
            >
              {label}
              {key === 'low' && stats.low > 0 && (
                <span className="tnum text-[12px] opacity-80">{stats.low}</span>
              )}
              {key === 'out' && stats.out > 0 && (
                <span className="tnum text-[12px] opacity-80">{stats.out}</span>
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="inventory-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="inventory-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="input h-9 w-auto max-w-[230px] bg-bg text-[13px]"
          >
            <option value="">All categories</option>
            {facets.categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <label htmlFor="inventory-sort" className="sr-only">
            Sort inventory
          </label>
          <select
            id="inventory-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="input h-9 w-auto bg-bg text-[13px]"
          >
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-3" role="status" aria-live="polite">
          Showing <span className="tnum font-medium text-ink">{visible.length}</span> of{' '}
          <span className="tnum font-medium text-ink">{medicines.length}</span> formulations
          {stockFilter === 'low' && ' · low stock only'}
        </p>
        {filtersActive && (
          <button type="button" onClick={resetFilters} className="btn btn-quiet btn-sm">
            Clear filters
          </button>
        )}
      </div>

      {loading && medicines.length === 0 && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading medicine inventory…
        </p>
      )}

      {!loading && error && (
        <Alert tone="danger" className="mt-5">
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

      {!loading && !error && medicines.length === 0 && (
        <div className="mt-6 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[16px] font-medium text-ink">No medicines are listed yet.</p>
          <p className="mx-auto mt-1.5 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
            Add your first formulation to open the wholesale catalogue.
          </p>
          <button type="button" onClick={openAdd} className="btn btn-primary btn-sm mt-5">
            <Plus {...icon} />
            Add medicine
          </button>
        </div>
      )}

      {!loading && !error && medicines.length > 0 && visible.length === 0 && (
        <div className="mt-6 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[16px] font-medium text-ink">No formulations match these filters.</p>
          <button type="button" onClick={resetFilters} className="btn btn-outline btn-sm mt-4">
            Clear filters
          </button>
        </div>
      )}

      {!error && visible.length > 0 && (
        <div className={cx('mt-5 overflow-x-auto rounded-[4px] border border-line bg-bg', loading && 'opacity-60')}>
          <table className="w-full min-w-[940px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface">
                <th scope="col" className="th">#</th>
                <th scope="col" className="th">Medicine</th>
                <th scope="col" className="th">Category &amp; form</th>
                <th scope="col" className="th text-right">Wholesale rate</th>
                <th scope="col" className="th text-right">MRP</th>
                <th scope="col" className="th text-right">Margin</th>
                <th scope="col" className="th">Stock on hand</th>
                <th scope="col" className="th text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((med, index) => {
                const badge = stockBadge(med);
                const margin = marginPercent(med);
                return (
                  <tr key={med.id} className="border-b border-line last:border-b-0">
                    <td className="td tnum align-top text-[13px] text-ink-3">{String(index + 1).padStart(2, '0')}</td>
                    <td className="td align-top">
                      <Link
                        to={`/catalog/${med.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-ink underline-offset-[3px] transition-colors duration-150 hover:text-accent-ink hover:underline"
                      >
                        {med.brandName}
                      </Link>
                      <p className="mt-0.5 max-w-[320px] text-[12px] leading-snug text-ink-2">{med.salt}</p>
                      <p className="mt-0.5 text-[12px] text-ink-3">
                        {med.manufacturer} · {med.packSize}
                        {med.batchNumber && <span className="tnum"> · Batch {med.batchNumber}</span>}
                      </p>
                    </td>
                    <td className="td align-top">
                      <p className="max-w-[190px] text-[13px] leading-snug text-ink-2">{med.category}</p>
                      <p className="mt-0.5 text-[12px] text-ink-3">{med.dosageForm}</p>
                    </td>
                    <td className="td tnum whitespace-nowrap text-right align-top font-medium text-ink">
                      {inr(med.wholesaleRate)}
                    </td>
                    <td className="td tnum whitespace-nowrap text-right align-top text-ink-2">{inr(med.mrp)}</td>
                    <td
                      className={cx(
                        'td tnum whitespace-nowrap text-right align-top text-[13px]',
                        margin > 0 ? 'text-ink-2' : 'text-ink-3'
                      )}
                    >
                      {margin > 0 ? `${margin}%` : 'At MRP'}
                    </td>
                    <td className="td align-top">
                      <span
                        className={cx(
                          'inline-flex items-center whitespace-nowrap rounded-[3px] px-2 py-1 text-[12px] font-medium leading-none',
                          TONE_BADGE[badge.tone]
                        )}
                      >
                        {badge.text}
                      </span>
                      <p className={cx('tnum mt-1.5 text-[12px]', TONE_TEXT[badge.tone])}>
                        Stock value {inr(Number(med.stock) * Number(med.wholesaleRate))}
                      </p>
                    </td>
                    <td className="td align-top text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(med)}
                          className="btn btn-outline btn-sm"
                          aria-label={`Edit ${med.brandName}`}
                        >
                          <Pencil {...icon} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleting(med);
                            setDeleteError('');
                          }}
                          className="btn btn-quiet btn-sm h-8 w-8 px-0 text-ink-3 hover:text-danger"
                          aria-label={`Delete ${med.brandName}`}
                          title="Delete medicine"
                        >
                          <Trash2 {...icon} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / edit dialog */}
      <MedicineModal
        open={modalOpen}
        medicine={editing}
        categories={facets.categories}
        dosageForms={facets.dosageForms}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      {/* Delete confirmation */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'var(--backdrop)' }}
            onClick={() => !deleteBusy && setDeleting(null)}
            aria-hidden="true"
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-medicine-title"
            className="relative mt-12 w-full max-w-md rounded-[4px] border border-line bg-bg p-6"
          >
            <h2 id="delete-medicine-title" className="text-[18px] font-semibold tracking-[-0.015em] text-ink">
              Remove {deleting.brandName}?
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
              It will disappear from the storefront catalogue immediately. Existing orders keep their recorded
              lines and prices. This cannot be undone from here.
            </p>
            {deleteError && (
              <Alert tone="danger" className="mt-4">
                {deleteError}
              </Alert>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                disabled={deleteBusy}
                className="btn btn-outline"
              >
                Keep medicine
              </button>
              <button type="button" onClick={confirmDelete} disabled={deleteBusy} className="btn btn-danger">
                {deleteBusy ? 'Removing…' : 'Remove from catalogue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
