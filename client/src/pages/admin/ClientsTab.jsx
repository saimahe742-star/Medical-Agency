import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import StatusBadge from '../../components/StatusBadge';
import { apiError, CLIENT_STATUS_TONE, cx, formatDate, pad2 } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const TABS = [
  ['all', 'All clients'],
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
];

const STATUS_LABEL = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' };

export default function ClientsTab({ onOpenApprovals }) {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/admin/clients')
      .then(({ data }) => {
        if (active) setClients(data.clients || []);
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'The client directory could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const counts = useMemo(() => {
    const map = { all: clients.length, pending: 0, approved: 0, rejected: 0 };
    clients.forEach((client) => {
      if (map[client.status] !== undefined) map[client.status] += 1;
    });
    return map;
  }, [clients]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((client) => {
      if (tab !== 'all' && client.status !== tab) return false;
      if (!q) return true;
      return [client.businessName, client.name, client.email, client.phone, client.gstin, client.drugLicense, client.region, client.pincode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [clients, tab, search]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Clients directory</h2>
          <p className="mt-1 max-w-[72ch] text-[14px] leading-relaxed text-ink-2">
            Every registered business account with its GSTIN, drug licence and delivery district. New applications
            are reviewed under Client approvals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            Refresh directory
          </button>
          {counts.pending > 0 && (
            <button type="button" onClick={onOpenApprovals} className="btn btn-primary btn-sm">
              Review {counts.pending} pending
              <ArrowRight {...icon} />
            </button>
          )}
        </div>
      </div>

      <div className="no-scrollbar mt-6 flex overflow-x-auto border-b border-line" role="tablist" aria-label="Filter clients by status">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cx(
              'inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3.5 text-[14px] font-medium transition-colors duration-150',
              tab === key ? 'border-accent text-ink' : 'border-transparent text-ink-3 hover:text-ink'
            )}
          >
            {label}
            <span className="tnum text-[12px] font-normal text-ink-3">{counts[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[360px]">
          <label htmlFor="clients-search" className="sr-only">
            Search clients
          </label>
          <Search {...icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            id="clients-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Business, contact, GSTIN or pincode"
            className="input pl-10"
          />
        </div>
        <p className="text-[13px] text-ink-3" role="status" aria-live="polite">
          <span className="tnum font-medium text-ink">{visible.length}</span> of{' '}
          <span className="tnum font-medium text-ink">{clients.length}</span> clients shown
        </p>
      </div>

      {loading && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading clients…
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
        <div className="mt-6 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[16px] font-medium text-ink">No clients match this view.</p>
          <p className="mx-auto mt-1.5 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
            Try another status tab or clear the search.
          </p>
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="mt-5 overflow-x-auto rounded-[4px] border border-line bg-bg">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface">
                <th scope="col" className="th">#</th>
                <th scope="col" className="th">Business &amp; contact</th>
                <th scope="col" className="th">GSTIN &amp; drug licence</th>
                <th scope="col" className="th">Delivery district</th>
                <th scope="col" className="th">Status</th>
                <th scope="col" className="th whitespace-nowrap">Registered</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((client, index) => (
                <tr key={client.id} className="border-b border-line last:border-b-0">
                  <td className="td tnum align-top text-[13px] text-ink-3">{pad2(index + 1)}</td>
                  <td className="td align-top">
                    <p className="font-medium text-ink">{client.businessName || '—'}</p>
                    <p className="mt-0.5 text-[13px] text-ink-2">{client.name}</p>
                    <p className="mt-0.5 text-[12px] text-ink-3">{client.email}</p>
                    <p className="tnum text-[12px] text-ink-3">{client.phone || '—'}</p>
                  </td>
                  <td className="td align-top">
                    <p className="tnum text-[13px] font-medium text-ink">{client.gstin || '—'}</p>
                    <p className="tnum mt-0.5 text-[12px] text-ink-2">{client.drugLicense || '—'}</p>
                    {client.address && (
                      <p className="mt-1 max-w-[260px] text-[12px] leading-snug text-ink-3">{client.address}</p>
                    )}
                  </td>
                  <td className="td align-top">
                    <p className="text-[13px] text-ink-2">{client.region || '—'}</p>
                    <p className="tnum mt-0.5 text-[12px] text-ink-3">PIN {client.pincode || '—'}</p>
                  </td>
                  <td className="td align-top">
                    <StatusBadge tone={CLIENT_STATUS_TONE[client.status] || 'neutral'}>
                      {STATUS_LABEL[client.status] || client.status}
                    </StatusBadge>
                  </td>
                  <td className="td tnum whitespace-nowrap align-top text-[13px] text-ink-2">
                    {formatDate(client.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
