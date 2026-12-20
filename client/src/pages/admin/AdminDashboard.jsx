import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, LayoutDashboard, MapPin, Pill, UserCheck, Users } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { apiError, cx, ROLE_LABEL } from '../../lib/format';
import AdminOrdersTab from './AdminOrdersTab';
import ApprovalsTab from './ApprovalsTab';
import AreasTab from './AreasTab';
import ClientsTab from './ClientsTab';
import InventoryTab from './InventoryTab';
import OverviewTab from './OverviewTab';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'staff'] },
  { key: 'approvals', label: 'Client approvals', icon: UserCheck, roles: ['admin'] },
  { key: 'orders', label: 'Wholesale orders', icon: ClipboardList, roles: ['admin', 'staff'] },
  { key: 'inventory', label: 'Medicine inventory', icon: Pill, roles: ['admin', 'staff'] },
  { key: 'areas', label: 'Service areas & PIN codes', icon: MapPin, roles: ['admin'] },
  { key: 'clients', label: 'Clients directory', icon: Users, roles: ['admin'] },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = user?.role;
  const allowedTabs = useMemo(() => TABS.filter((item) => item.roles.includes(role)), [role]);

  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = allowedTabs.some((item) => item.key === rawTab) ? rawTab : 'overview';
  const focusOrderId = searchParams.get('order');
  const stockFilter = searchParams.get('stock') === 'low' ? 'low' : 'all';

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const [summaryKey, setSummaryKey] = useState(0);

  // Staff cannot open admin-only tabs; send them back to the overview URL.
  useEffect(() => {
    if (rawTab !== activeTab) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'overview');
      next.delete('order');
      next.delete('stock');
      setSearchParams(next, { replace: true });
    }
  }, [rawTab, activeTab, searchParams, setSearchParams]);

  useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    api
      .get('/admin/summary')
      .then(({ data }) => {
        if (!active) return;
        setSummary(data);
        setSummaryError('');
      })
      .catch((err) => {
        if (active) setSummaryError(apiError(err, 'The wholesale summary could not be loaded.').message);
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [summaryKey]);

  const refreshSummary = useCallback(() => setSummaryKey((key) => key + 1), []);

  const goToTab = useCallback(
    (key, params = {}) => {
      const target = allowedTabs.some((item) => item.key === key) ? key : 'overview';
      const next = new URLSearchParams();
      next.set('tab', target);
      if (params.order) next.set('order', params.order);
      if (params.stock) next.set('stock', params.stock);
      setSearchParams(next);
      window.scrollTo(0, 0);
    },
    [allowedTabs, setSearchParams]
  );

  const badgeFor = (key) => {
    if (!summary) return null;
    if (key === 'approvals' && summary.pendingClientApprovals > 0) return summary.pendingClientApprovals;
    if (key === 'orders' && (summary.ordersByStatus?.Pending || 0) > 0) return summary.ordersByStatus.Pending;
    if (key === 'inventory' && summary.lowStockMedicines > 0) return summary.lowStockMedicines;
    return null;
  };

  return (
    <>
      {/* Control hub masthead + tab strip */}
      <section className="no-print bg-nav-bg text-nav-ink">
        <div className="container-x pt-9 lg:pt-11">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <div>
              <p className="flex items-center gap-2.5 text-[13px] font-medium text-nav-muted">
                <span className="h-2 w-2 shrink-0 bg-accent" aria-hidden="true" />
                Sakthimurugan Medical Agency · Erode
              </p>
              <h1 className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] sm:text-[40px]">
                Control hub
              </h1>
              <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-nav-muted">
                {role === 'admin'
                  ? 'Approve business clients, move wholesale orders through dispatch and keep the catalogue, stock and delivery pincodes current.'
                  : 'Confirm and dispatch wholesale orders and keep medicine stock and pricing current.'}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[14px] font-medium text-nav-ink">{user.name}</p>
              <p className="mt-0.5 text-[13px] text-nav-muted">
                {ROLE_LABEL[role] || role} · {user.email}
              </p>
            </div>
          </div>

          <div
            className="no-scrollbar mt-8 flex gap-1 overflow-x-auto border-b border-nav-line"
            role="tablist"
            aria-label="Control hub sections"
          >
            {allowedTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              const badge = badgeFor(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToTab(item.key)}
                  className={cx(
                    'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[14px] font-medium transition-colors duration-150',
                    active ? 'border-accent text-nav-ink' : 'border-transparent text-nav-muted hover:text-nav-ink'
                  )}
                >
                  <Icon {...icon} className={active ? 'text-nav-ink' : 'text-nav-muted'} />
                  {item.label}
                  {badge !== null && (
                    <span
                      className={cx(
                        'tnum rounded-[3px] px-1.5 py-0.5 text-[11px] font-semibold leading-none',
                        active ? 'bg-accent text-accent-fg' : 'bg-nav-line text-nav-ink'
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active section */}
      <div className="container-x py-8 lg:py-10">
        {activeTab === 'overview' && (
          <OverviewTab
            summary={summary}
            loading={summaryLoading}
            error={summaryError}
            onRetry={refreshSummary}
            onNavigate={goToTab}
            onEditMedicine={(medicine) => {
              goToTab('inventory');
              // The inventory table is filtered by search; pass the brand via session storage so the row is easy to find.
              try {
                window.sessionStorage.setItem('sma_inventory_focus', medicine.brandName);
              } catch {
                /* storage may be blocked; navigation still works */
              }
            }}
            user={user}
          />
        )}

        {activeTab === 'approvals' && <ApprovalsTab onChanged={refreshSummary} />}

        {activeTab === 'orders' && (
          <AdminOrdersTab focusOrderId={focusOrderId || null} onChanged={refreshSummary} />
        )}

        {activeTab === 'inventory' && (
          <InventoryTab initialStockFilter={stockFilter} onChanged={refreshSummary} />
        )}

        {activeTab === 'areas' && <AreasTab onChanged={refreshSummary} />}

        {activeTab === 'clients' && <ClientsTab onOpenApprovals={() => goToTab('approvals')} />}
      </div>
    </>
  );
}
