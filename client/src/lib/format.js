export const cx = (...parts) => parts.filter(Boolean).join(' ');

export const GST_RATE = 12;
export const LOW_STOCK_THRESHOLD = 30;

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const inr = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '₹0.00';
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const formatDateTime = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const formatDate = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const ROLE_LABEL = {
  admin: 'Administrator',
  staff: 'Wholesale desk',
  client: 'Business client',
};

export const CLIENT_STATUS_TONE = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'danger',
};

export const TONE_TEXT = {
  neutral: 'text-ink',
  accent: 'text-accent-ink',
  ok: 'text-ok',
  warn: 'text-warn',
  danger: 'text-danger',
};

export const TONE_BADGE = {
  neutral: 'bg-surface-2 text-ink-2',
  accent: 'bg-accent-soft text-accent-ink',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
};

export const TONE_BAR = {
  neutral: 'bg-ink-3',
  accent: 'bg-accent',
  ok: 'bg-ok',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

/**
 * Status flow of a wholesale order. Shared labels only — timestamps and notes
 * always come from the order's recorded statusHistory, never from the client.
 */
export const STATUS_FLOW = ['Pending', 'Confirmed', 'Processing', 'Dispatched', 'Delivered'];

export const STATUS_META = {
  Pending: {
    tone: 'warn',
    blurb: 'Order received. The wholesale desk will verify stock and confirm it.',
  },
  Confirmed: {
    tone: 'accent',
    blurb: 'Stock is reserved and the GST tax invoice is confirmed.',
  },
  Processing: {
    tone: 'accent',
    blurb: 'The order is being packed at the Erode dispatch hub.',
  },
  Dispatched: {
    tone: 'accent',
    blurb: 'Handed to the delivery route with delivery details recorded.',
  },
  Delivered: {
    tone: 'ok',
    blurb: 'Delivered to the registered business address.',
  },
  Cancelled: {
    tone: 'danger',
    blurb: 'This order was cancelled before delivery.',
  },
};

export const statusTone = (status) => STATUS_META[status]?.tone || 'neutral';

export function stockState(stock) {
  const n = Number(stock) || 0;
  if (n <= 0) return { label: 'Out of stock', tone: 'danger' };
  if (n <= LOW_STOCK_THRESHOLD) {
    return { label: `Only ${n.toLocaleString('en-IN')} pack${n === 1 ? '' : 's'} left`, tone: 'warn' };
  }
  return { label: `In stock · ${n.toLocaleString('en-IN')} packs`, tone: 'ok' };
}

export function marginPercent(medicine) {
  const mrp = Number(medicine?.mrp) || 0;
  const rate = Number(medicine?.wholesaleRate) || 0;
  if (mrp <= 0 || rate >= mrp) return 0;
  return Math.round(((mrp - rate) / mrp) * 100);
}

/** Normalises an axios error into { message, errors, status }. */
export function apiError(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  return {
    message: data?.message || (error?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Check that the API is running.' : fallback),
    errors: data?.errors && typeof data.errors === 'object' ? data.errors : {},
    status: error?.response?.status,
  };
}

export const homeFor = (user) => (user && (user.role === 'admin' || user.role === 'staff') ? '/admin' : '/catalog');

export const pad2 = (n) => String(n).padStart(2, '0');
