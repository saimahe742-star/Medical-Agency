import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { connectDB } from './config/db.js';
import { bootstrapAdmin, bootstrapStaff, seedDatabase } from './seed.js';
import authRoutes from './routes/auth.routes.js';
import medicineRoutes from './routes/medicine.routes.js';
import serviceAreaRoutes from './routes/serviceArea.routes.js';
import orderRoutes from './routes/order.routes.js';
import adminRoutes from './routes/admin.routes.js';

const app = express();

// Security headers (nosniff, frame deny, referrer policy, CSP, HSTS). The API is
// JSON-only and authenticates with Bearer tokens, so cross-origin resource
// sharing is governed by CORS below rather than CORP.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Set CLIENT_ORIGIN (comma-separated) when the frontend is hosted on another origin.
const allowedOrigins = String(process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors(allowedOrigins.length > 0 ? { origin: allowedOrigins } : {}));
if (process.env.TRUST_PROXY) {
  // "1" must be a hop count (number), not an IP/subnet string.
  const raw = process.env.TRUST_PROXY.trim();
  app.set('trust proxy', /^\d+$/.test(raw) ? Number(raw) : raw === 'true' ? true : raw);
}
app.use(express.json({ limit: '100kb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'sakthimurugan-wholesale-api', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/service-areas', serviceAreaRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// 404 for unknown API routes
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// Centralised error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err?.name === 'ValidationError') {
    const errors = {};
    for (const [key, val] of Object.entries(err.errors || {})) {
      errors[key] = val.message;
    }
    return res.status(400).json({ message: 'Check the submitted fields.', errors });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'That value is already in use.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must be valid JSON.' });
  }
  console.error('[error]', err);
  res.status(err?.status || 500).json({ message: err?.expose ? err.message : 'Something went wrong on the server.' });
});

const PORT = Number(process.env.PORT) || 5000;

// With MONGODB_URI set, the app uses that database as-is and only creates the
// initial administrator from ADMIN_EMAIL / ADMIN_PASSWORD when none exists.
// The throw-away in-memory demo database is only used when ALLOW_DEMO=true and
// NODE_ENV is not "production"; otherwise the server refuses to start.
const useRealDatabase = Boolean(process.env.MONGODB_URI);
const useDemoMode = !useRealDatabase && process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO === 'true';
const useDemoSeed = useDemoMode && process.env.SEED_DEMO !== 'false';

async function start() {
  if (useRealDatabase) {
    const jwtSecret = String(process.env.JWT_SECRET || '').trim();
    if (!jwtSecret || jwtSecret === 'change-this-secret-in-production') {
      throw new Error('JWT_SECRET must be set to a private random value in server/.env when MONGODB_URI is used.');
    }
  } else if (!useDemoMode) {
    throw new Error(
      'MONGODB_URI is not set. Add it to server/.env to use your database, or set ALLOW_DEMO=true for the temporary in-memory demo (never in production).'
    );
  }
  await connectDB();
  if (useDemoSeed) {
    await seedDatabase();
  }
  // Always run the bootstraps: they are no-ops once an account exists, and they
  // are the only way to recover an admin on a database where seeding was skipped.
  await bootstrapAdmin();
  await bootstrapStaff();
  app.listen(PORT, () => {
    console.log(`[api] Sakthimurugan Wholesale API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[api] Failed to start:', err);
  process.exit(1);
});
