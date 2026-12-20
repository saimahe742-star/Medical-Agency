import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { asyncHandler, clean, isSixDigitPincode, isValidEmail, isValidPhone } from '../utils.js';

const router = Router();

// Compared against when the email is unknown, so a miss costs the same time as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-for-timing', 10);

// Counted per IP + email so an attacker cannot lock out someone else's account from another address.
const loginLimiter = rateLimit({
  name: 'login',
  windowMs: 15 * 60 * 1000,
  max: 10,
  key: (req) => `${req.ip}|${String(req.body?.email || '').trim().toLowerCase()}`,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
});

const registerLimiter = rateLimit({
  name: 'register',
  windowMs: 60 * 60 * 1000,
  max: 10,
  key: (req) => req.ip,
  message: 'Too many registration attempts. Please try again later.',
});

/**
 * POST /api/auth/register
 * Registers a business client. New clients stay in "pending" until an admin verifies them.
 */
router.post(
  '/register',
  registerLimiter,
  asyncHandler(async (req, res) => {
    const fields = {
      businessName: clean(req.body.businessName),
      name: clean(req.body.name),
      email: clean(req.body.email || '').toLowerCase(),
      phone: clean(req.body.phone),
      gstin: clean(req.body.gstin || '').toUpperCase(),
      drugLicense: clean(req.body.drugLicense || '').toUpperCase(),
      address: clean(req.body.address),
      region: clean(req.body.region),
      pincode: clean(req.body.pincode),
    };
    const password = String(req.body.password || '');

    const required = [
      ['businessName', 'Business name'],
      ['name', 'Contact person'],
      ['email', 'Email'],
      ['phone', 'Phone'],
      ['gstin', 'GSTIN'],
      ['drugLicense', 'Drug licence number'],
      ['address', 'Address'],
      ['region', 'Region'],
      ['pincode', 'Pincode'],
    ];
    const errors = {};
    for (const [key, label] of required) {
      if (!fields[key]) errors[key] = `${label} is required.`;
    }
    if (fields.email && !isValidEmail(fields.email)) errors.email = 'Enter a valid email address.';
    if (fields.phone && !isValidPhone(fields.phone)) errors.phone = 'Enter a valid phone number.';
    if (fields.pincode && !isSixDigitPincode(fields.pincode)) errors.pincode = 'Enter a 6-digit pincode.';
    if (!/^[0-9A-Z]{15}$/.test(fields.gstin || '')) errors.gstin = 'GSTIN must be 15 letters or digits.';
    if ((fields.drugLicense || '').length < 4) errors.drugLicense = 'Enter your drug licence number.';
    if (password.length < 8) errors.password = 'Password must be at least 8 characters.';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Check the highlighted fields.', errors });
    }

    const existing = await User.findOne({ email: fields.email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.', errors: { email: 'Email is already registered.' } });
    }

    const user = new User({ ...fields, role: 'client', status: 'pending' });
    await user.setPassword(password);
    await user.save();

    res.status(201).json({
      message: 'Business account registered. An admin will verify your details before ordering is enabled.',
      user: user.toJSON(),
    });
  })
);

/** POST /api/auth/login — returns a JWT and the user record. */
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const email = clean(req.body.email || '').toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Enter your email and password.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !passwordOk) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    if (user.role === 'client' && user.status === 'pending') {
      return res.status(403).json({ message: 'Your business account is awaiting admin approval.' });
    }
    if (user.role === 'client' && user.status === 'rejected') {
      return res.status(403).json({ message: 'Your business account was not approved. Contact the agency.' });
    }

    res.json({ token: signToken(user), user: user.toJSON() });
  })
);

/** GET /api/auth/me — current signed-in user. */
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toJSON() });
  })
);

export default router;
