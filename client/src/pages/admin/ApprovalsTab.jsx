import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, CircleCheck, CircleX, MapPin } from 'lucide-react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import StatusBadge from '../../components/StatusBadge';
import { apiError, CLIENT_STATUS_TONE, cx, formatDate, pad2 } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const TABS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['all', 'All clients'],
];

const STATUS_LABEL = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' };

function Fact({ label, children, wide = false }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-[12px] text-ink-3">{label}</dt>
      <dd className="mt-1 break-words text-[14px] leading-snug text-ink">{children || '—'}</dd>
    </div>
  );
}

export default function ApprovalsTab({ onChanged }) {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('pending');
  const [expandedId, setExpandedId] = useState(null);
  const [confirm, setConfirm] = useState(null); // { id, action: 'reject' | 'approve' }
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState('');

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
        if (active) setError(apiError(err, 'Client applications could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const counts = useMemo(() => {
    const map = { pending: 0, approved: 0, rejected: 0, all: clients.length };
    clients.forEach((client) => {
      if (map[client.status] !== undefined) map[client.status] += 1;
    });
    return map;
  }, [clients]);

  const visible = tab === 'all' ? clients : clients.filter((client) => client.status === tab);

  // Keep the visible tab sensible after an action empties it.
  useEffect(() => {
    if (!loading && !error && visible.length === 0 && tab !== 'all' && counts[tab] === 0 && counts.pending > 0) {
      setExpandedId(null);
    }
  }, [loading, error, visible.length, tab, counts]);

  const runAction = async (client, action) => {
    setBusy(client.id);
    setActionError(null);
    setNotice('');
    try {
      const { data } = await api.patch(`/admin/clients/${client.id}/${action}`, {});
      const updated = data.client;
      setClients((current) => current.map((item) => (item.id === client.id ? { ...item, ...updated } : item)));
      setConfirm(null);
      setNotice(
        action === 'approve'
          ? `${updated.businessName || updated.name} approved. They can now sign in and place wholesale orders.`
          : `${updated.businessName || updated.name} rejected. Signing in stays blocked for this email.`
      );
      onChanged?.();
    } catch (err) {
      setActionError({ id: client.id, message: apiError(err, 'The application could not be updated.').message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Client approvals</h2>
          <p className="mt-1 max-w-[70ch] text-[14px] leading-relaxed text-ink-2">
            Verify each business&rsquo;s GSTIN, drug licence and delivery pincode before approving wholesale
            access. Pending accounts cannot sign in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setReloadKey((key) => key + 1);
            setNotice('');
          }}
          disabled={loading}
          className="btn btn-outline btn-sm"
        >
          Refresh list
        </button>
      </div>

      <div className="no-scrollbar mt-6 flex overflow-x-auto border-b border-line" role="tablist" aria-label="Filter clients by status">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              setConfirm(null);
              setExpandedId(null);
            }}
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

      {notice && (
        <Alert tone="ok" className="mt-5">
          {notice}
        </Alert>
      )}

      {loading && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading client applications…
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
        <div className="mt-8 rounded-[4px] border border-line px-6 py-12 text-center">
          <p className="text-[16px] font-medium text-ink">
            {tab === 'pending'
              ? 'No applications are waiting for review.'
              : `No ${tab === 'all' ? 'clients' : tab} clients yet.`}
          </p>
          <p className="mx-auto mt-1.5 max-w-[52ch] text-[14px] leading-relaxed text-ink-2">
            {tab === 'pending'
              ? 'New B2B registrations appear here with their GSTIN and drug licence for verification.'
              : 'Switch tabs to see clients in another state.'}
          </p>
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <ul className="mt-6 space-y-3">
          {visible.map((client, index) => {
            const expanded = expandedId === client.id;
            const isPending = client.status === 'pending';
            const busyHere = busy === client.id;
            const displayName = client.businessName || client.name;
            return (
              <li key={client.id} className="rounded-[4px] border border-line bg-bg">
                <div className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
                  <div className="flex min-w-0 gap-3 md:col-span-5">
                    <span className="tnum pt-0.5 text-[13px] font-semibold text-accent-ink">{pad2(index + 1)}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink" title={displayName}>
                        {displayName}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-ink-2">
                        {client.name}
                        <span className="text-ink-3"> · {client.email}</span>
                      </p>
                    </div>
                  </div>
                  <div className="min-w-0 md:col-span-3">
                    <p className="tnum truncate text-[13px] font-medium text-ink" title={client.gstin}>
                      GSTIN {client.gstin || '—'}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-3">
                      <MapPin {...icon} className="shrink-0" />
                      <span className="truncate">
                        {client.region || 'District not set'} · PIN <span className="tnum">{client.pincode || '—'}</span>
                      </span>
                    </p>
                  </div>
                  <div className="md:col-span-2">
                    <StatusBadge tone={CLIENT_STATUS_TONE[client.status] || 'neutral'}>
                      {STATUS_LABEL[client.status] || client.status}
                    </StatusBadge>
                    <p className="mt-1.5 text-[12px] text-ink-3">Applied {formatDate(client.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
                    {isPending && confirm?.id !== client.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirm({ id: client.id, action: 'approve' });
                            setActionError(null);
                            setExpandedId(client.id);
                          }}
                          disabled={busyHere}
                          className="btn btn-primary btn-sm"
                        >
                          Review &amp; approve
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedId(expanded ? null : client.id);
                        setConfirm(null);
                      }}
                      aria-expanded={expanded}
                      className="btn btn-quiet btn-sm"
                    >
                      {expanded ? 'Hide file' : 'View file'}
                      <ChevronDown
                        {...icon}
                        className={cx('transition-transform duration-150', expanded && 'rotate-180')}
                      />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-line bg-surface px-5 py-5">
                    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                      <Fact label="Registered business name">{client.businessName || '—'}</Fact>
                      <Fact label="Contact person">{client.name}</Fact>
                      <Fact label="Phone">
                        <span className="tnum">{client.phone || '—'}</span>
                      </Fact>
                      <Fact label="Email">{client.email}</Fact>
                      <Fact label="GSTIN">
                        <span className="tnum">{client.gstin || '—'}</span>
                      </Fact>
                      <Fact label="Drug licence">
                        <span className="tnum">{client.drugLicense || '—'}</span>
                      </Fact>
                      <Fact label="District">{client.region || '—'}</Fact>
                      <Fact label="Delivery pincode">
                        <span className="tnum">{client.pincode || '—'}</span>
                      </Fact>
                      <Fact label="Registered on">{formatDate(client.createdAt)}</Fact>
                      <Fact label="Business address" wide>
                        {client.address || '—'}
                      </Fact>
                    </dl>

                    {actionError?.id === client.id && (
                      <Alert tone="danger" className="mt-5">
                        {actionError.message}
                      </Alert>
                    )}

                    {isPending && confirm?.id === client.id && (
                      <div className="mt-5 rounded-[4px] border border-line-strong bg-bg p-4">
                        {confirm.action === 'approve' ? (
                          <>
                            <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
                              <CircleCheck {...icon} className="text-ok" />
                              Approve {displayName}?
                            </p>
                            <p className="mt-1.5 max-w-[74ch] text-[13px] leading-relaxed text-ink-2">
                              Check that the GSTIN and drug licence above match the documents on file. Once approved
                              the account can sign in, order at wholesale rates and receive GST invoices.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={() => runAction(client, 'approve')}
                                disabled={busyHere}
                                className="btn btn-primary btn-sm"
                              >
                                {busyHere ? 'Approving…' : 'Yes, approve client'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirm(null)}
                                disabled={busyHere}
                                className="btn btn-outline btn-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
                              <CircleX {...icon} className="text-danger" />
                              Reject {displayName}?
                            </p>
                            <p className="mt-1.5 max-w-[74ch] text-[13px] leading-relaxed text-ink-2">
                              The account stays blocked and this email cannot sign in. Only reject when the GSTIN or
                              drug licence details are missing or do not match.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={() => runAction(client, 'reject')}
                                disabled={busyHere}
                                className="btn btn-danger btn-sm"
                              >
                                {busyHere ? 'Rejecting…' : 'Yes, reject application'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirm(null)}
                                disabled={busyHere}
                                className="btn btn-outline btn-sm"
                              >
                                Keep pending
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {isPending && confirm?.id !== client.id && (
                      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line pt-4">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirm({ id: client.id, action: 'approve' });
                            setActionError(null);
                          }}
                          className="btn btn-primary btn-sm"
                        >
                          <CircleCheck {...icon} />
                          Approve client
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirm({ id: client.id, action: 'reject' });
                            setActionError(null);
                          }}
                          className="btn btn-danger btn-sm"
                        >
                          <CircleX {...icon} />
                          Reject application
                        </button>
                      </div>
                    )}

                    {!isPending && confirm?.id === client.id && confirm.action === 'approve' && (
                      <div className="mt-5 rounded-[4px] border border-line-strong bg-bg p-4">
                        <p className="text-[14px] font-medium text-ink">Approve {displayName}?</p>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
                          The account will be able to sign in and place wholesale orders.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            onClick={() => runAction(client, 'approve')}
                            disabled={busyHere}
                            className="btn btn-primary btn-sm"
                          >
                            {busyHere ? 'Approving…' : 'Yes, approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirm(null)}
                            disabled={busyHere}
                            className="btn btn-outline btn-sm"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {client.status === 'rejected' && confirm?.id !== client.id && (
                      <div className="mt-5 border-t border-line pt-4">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirm({ id: client.id, action: 'approve' });
                            setActionError(null);
                          }}
                          className="btn btn-outline btn-sm"
                        >
                          Reconsider &amp; approve
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
