import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import MedicineCard from '../components/MedicineCard';
import { apiError, cx } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const SORT_OPTIONS = [
  ['popular', 'Most stocked first'],
  ['name', 'Name A–Z'],
  ['priceAsc', 'Wholesale rate: low to high'],
  ['priceDesc', 'Wholesale rate: high to low'],
];

function CheckOption({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-0.5 text-sm leading-snug text-ink-2 transition-colors duration-150 hover:text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded-[2px] border-line-strong [accent-color:var(--accent)]"
      />
      <span>{label}</span>
    </label>
  );
}

function FilterGroup({ title, options, value, onSelect }) {
  const headingId = `filter-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="border-t border-line py-5" role="group" aria-labelledby={headingId}>
      <p id={headingId} className="text-[13px] font-semibold text-ink">
        {title}
      </p>
      <div className="mt-3 space-y-2">
        <CheckOption label="All" checked={!value} onChange={() => onSelect('')} />
        {options.map((option) => (
          <CheckOption
            key={option}
            label={option}
            checked={value === option}
            onChange={() => onSelect(value === option ? '' : option)}
          />
        ))}
      </div>
    </div>
  );
}

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();

  const query = useMemo(() => {
    const sort = searchParams.get('sort') || 'popular';
    return {
      search: searchParams.get('search') || '',
      category: searchParams.get('category') || '',
      manufacturer: searchParams.get('manufacturer') || '',
      dosageForm: searchParams.get('dosageForm') || '',
      inStock: searchParams.get('inStock') === '1',
      sort: SORT_OPTIONS.some(([value]) => value === sort) ? sort : 'popular',
    };
  }, [searchParams]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [searchText, setSearchText] = useState(query.search);
  const [showFilters, setShowFilters] = useState(false);

  const updateParam = useCallback(
    (key, value) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (key === 'inStock') {
            if (value) next.set('inStock', '1');
            else next.delete('inStock');
          } else if (value === '' || value === null || value === undefined || (key === 'sort' && value === 'popular')) {
            next.delete(key);
          } else {
            next.set(key, String(value));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Reflect outside changes (header search, category link, clear all) in the search box.
  useEffect(() => {
    setSearchText((current) => (current.trim() === query.search ? current : query.search));
  }, [query.search]);

  // Debounce typing into the URL.
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === query.search) return undefined;
    const timer = window.setTimeout(() => updateParam('search', trimmed), 350);
    return () => window.clearTimeout(timer);
  }, [searchText, query.search, updateParam]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = {};
    if (query.search) params.search = query.search;
    if (query.category) params.category = query.category;
    if (query.manufacturer) params.manufacturer = query.manufacturer;
    if (query.dosageForm) params.dosageForm = query.dosageForm;
    if (query.inStock) params.inStock = '1';
    if (query.sort !== 'popular') params.sort = query.sort;

    api
      .get('/medicines', { params })
      .then(({ data: payload }) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'The catalogue could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query.search, query.category, query.manufacturer, query.dosageForm, query.inStock, query.sort, reloadKey]);

  const activeFilters = [];
  if (query.search) activeFilters.push({ key: 'search', label: `Search: “${query.search}”` });
  if (query.category) activeFilters.push({ key: 'category', label: query.category });
  if (query.dosageForm) activeFilters.push({ key: 'dosageForm', label: query.dosageForm });
  if (query.manufacturer) activeFilters.push({ key: 'manufacturer', label: query.manufacturer });
  if (query.inStock) activeFilters.push({ key: 'inStock', label: 'In stock only' });

  const clearAll = () => {
    setSearchText('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        ['search', 'category', 'manufacturer', 'dosageForm', 'inStock', 'sort'].forEach((key) => next.delete(key));
        return next;
      },
      { replace: true }
    );
  };

  const removeFilter = (key) => {
    if (key === 'search') setSearchText('');
    updateParam(key, key === 'inStock' ? false : '');
  };

  const facets = data?.facets || { categories: [], dosageForms: [], manufacturers: [] };
  const items = data?.items || [];
  const hasActive = activeFilters.length > 0 || query.sort !== 'popular';

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="container-x py-10 lg:py-12">
          <p className="text-[13px] font-medium text-ink-2">Wholesale catalogue</p>
          <h1 className="mt-3 text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px]">
            Medicines &amp; formulations
          </h1>
          <p className="mt-3 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">
            Wholesale net rates before 12% GST, with stock read live from the agency&rsquo;s inventory. Only
            approved business accounts can place orders.
          </p>
        </div>
      </section>

      <div className="container-x py-8 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Filters */}
          <aside className={cx('lg:col-span-3', showFilters ? 'block' : 'hidden lg:block')}>
            <div className="lg:sticky lg:top-6">
              <div className="border-t border-ink pt-5">
                <label htmlFor="catalog-search" className="label">
                  Search the catalogue
                </label>
                <div className="relative">
                  <Search {...icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                  <input
                    id="catalog-search"
                    type="search"
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="Brand, salt, manufacturer…"
                    className="input pl-10"
                  />
                </div>
              </div>

              <div className="border-t border-line py-5">
                <p className="text-[13px] font-semibold text-ink">Availability</p>
                <div className="mt-3">
                  <CheckOption
                    label="In stock only"
                    checked={query.inStock}
                    onChange={(event) => updateParam('inStock', event.target.checked)}
                  />
                </div>
              </div>

              <FilterGroup
                title="Therapeutic category"
                options={facets.categories}
                value={query.category}
                onSelect={(value) => updateParam('category', value)}
              />
              <FilterGroup
                title="Dosage form"
                options={facets.dosageForms}
                value={query.dosageForm}
                onSelect={(value) => updateParam('dosageForm', value)}
              />
              <FilterGroup
                title="Manufacturer"
                options={facets.manufacturers}
                value={query.manufacturer}
                onSelect={(value) => updateParam('manufacturer', value)}
              />

              {hasActive && (
                <button type="button" onClick={clearAll} className="btn btn-outline btn-sm mt-2 w-full">
                  Clear all filters
                </button>
              )}
            </div>
          </aside>

          {/* Results */}
          <section className="lg:col-span-9" aria-label="Catalogue results">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <p className="text-[14px] text-ink-2" role="status" aria-live="polite">
                Showing <span className="tnum font-medium text-ink">{data?.total ?? 0}</span> of{' '}
                <span className="tnum font-medium text-ink">{data?.totalAll ?? 0}</span> formulations
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFilters((value) => !value)}
                  className="btn btn-outline btn-sm lg:hidden"
                  aria-expanded={showFilters}
                  aria-controls="catalogue-filters"
                >
                  <SlidersHorizontal {...icon} />
                  {showFilters ? 'Hide filters' : 'Filters'}
                  {activeFilters.length > 0 && (
                    <span className="tnum rounded-[2px] bg-accent px-1.5 py-0.5 text-[11px] font-semibold leading-none text-accent-fg">
                      {activeFilters.length}
                    </span>
                  )}
                </button>
                <label htmlFor="catalog-sort" className="sr-only">
                  Sort formulations
                </label>
                <select
                  id="catalog-sort"
                  value={query.sort}
                  onChange={(event) => updateParam('sort', event.target.value)}
                  className="input h-9 w-auto py-0 pr-8 text-[13px]"
                >
                  {SORT_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      Sort: {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeFilters.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
                {activeFilters.map((filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => removeFilter(filter.key)}
                    className="inline-flex items-center gap-1.5 rounded-[3px] border border-line bg-surface px-2.5 py-1.5 text-[13px] leading-none text-ink-2 transition-colors duration-150 hover:border-ink hover:text-ink"
                    aria-label={`Remove filter ${filter.label}`}
                  >
                    {filter.label}
                    <X {...icon} />
                  </button>
                ))}
              </div>
            )}

            {error && (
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

            {loading && !data && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading catalogue">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-[300px] rounded-[4px] border border-line bg-surface" />
                ))}
              </div>
            )}

            {data && items.length === 0 && !loading && (
              <div className="mt-6 rounded-[4px] border border-line px-6 py-14 text-center">
                <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-ink">No formulations match these filters.</h2>
                <p className="mx-auto mt-2 max-w-[46ch] text-[14px] leading-relaxed text-ink-2">
                  Try a different brand or salt, or clear the filters to see the full catalogue again.
                </p>
                <button type="button" onClick={clearAll} className="btn btn-primary mt-6">
                  Clear all filters
                </button>
              </div>
            )}

            {data && items.length > 0 && (
              <div
                className={cx('mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3', loading && 'opacity-60')}
                aria-busy={loading}
              >
                {items.map((medicine, index) => (
                  <MedicineCard key={medicine.id} medicine={medicine} index={index} />
                ))}
              </div>
            )}

            {data && loading && (
              <p className="mt-4 text-[13px] text-ink-3" role="status">
                Updating results…
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
