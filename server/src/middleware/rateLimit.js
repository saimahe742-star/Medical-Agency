import RateLimit from '../models/RateLimit.js';
import { asyncHandler } from '../utils.js';

const EPOCH = new Date(0);

async function bump(id, now, resetAt) {
  const update = [
    {
      $set: {
        count: {
          $cond: [
            { $lte: [{ $ifNull: ['$resetAt', EPOCH] }, now] },
            1,
            { $add: [{ $ifNull: ['$count', 0] }, 1] },
          ],
        },
        resetAt: {
          $cond: [{ $lte: [{ $ifNull: ['$resetAt', EPOCH] }, now] }, resetAt, '$resetAt'],
        },
      },
    },
  ];
  // Two first requests for the same key can race on upsert; retry once on that duplicate.
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await RateLimit.findOneAndUpdate({ _id: id }, update, { upsert: true, new: true, lean: true });
    } catch (err) {
      if (err?.code !== 11000 || attempt >= 1) throw err;
    }
  }
}

/**
 * Fixed-window rate limiter stored in MongoDB, so counters are shared by every
 * API process and survive restarts. If the database is unavailable the request
 * fails closed (500) rather than bypassing the limit.
 */
export function rateLimit({ name, windowMs, max, key = (req) => req.ip, message }) {
  return asyncHandler(async (req, res, next) => {
    const now = new Date();
    const resetAt = new Date(now.getTime() + windowMs);
    const id = `${name}:${key(req) || 'unknown'}`;

    const entry = await bump(id, now, resetAt);

    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt.getTime() - now.getTime()) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        message: message || 'Too many attempts. Please wait a while and try again.',
      });
    }

    next();
  });
}
