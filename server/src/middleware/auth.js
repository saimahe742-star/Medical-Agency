import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { asyncHandler } from '../utils.js';

// In-memory demo mode has no JWT_SECRET; sign with a random per-process secret
// instead of a published constant so tokens can never be forged across installs.
let fallbackSecret = null;
const secret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!fallbackSecret) fallbackSecret = randomBytes(32).toString('hex');
  return fallbackSecret;
};

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, secret(), {
    algorithm: 'HS256',
    expiresIn: '7d',
  });
}

/** Requires a valid Bearer token. Attaches the active user to req.user. */
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Sign in to continue.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return res.status(401).json({ message: 'Account not found.' });
  }
  if (user.role === 'client' && user.status !== 'approved') {
    return res.status(403).json({ message: 'Your business account is not active.' });
  }

  req.user = user;
  next();
});

/** Restricts a route to the given roles. Use after `protect`. */
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do that.' });
    }
    next();
  };
