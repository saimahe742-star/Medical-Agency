export const GST_RATE = 12;
export const LOW_STOCK_THRESHOLD = 30;

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isSixDigitPincode = (value) => /^\d{6}$/.test(String(value || '').trim());

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());

export const isValidPhone = (value) => /^[0-9+\-\s]{10,15}$/.test(String(value || '').trim());

export const clean = (value) => (typeof value === 'string' ? value.trim() : value);
