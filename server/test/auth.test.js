import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import RateLimit from '../src/models/RateLimit.js';
import authRoutes from '../src/routes/auth.routes.js';

let server;
let base;

const REGISTRATION = {
  businessName: 'Test Pharmacy',
  name: 'Test Owner',
  email: 'owner@test.in',
  phone: '9876543210',
  gstin: '33ABCDE1234F1Z5',
  drugLicense: 'TN-20B-1234',
  address: '10 Test Street, Erode',
  region: 'Erode',
  pincode: '638001',
};

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, data: await res.json() };
}

async function makeApprovedUser(email, password) {
  const user = new User({ role: 'client', name: 'Rate Test', email, status: 'approved' });
  await user.setPassword(password);
  return user.save();
}

before(async () => {
  delete process.env.MONGODB_URI;
  process.env.JWT_SECRET = 'test-secret';
  await connectDB();

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => res.status(500).json({ message: err.message }));

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
});

// Makes 3 register requests, counted by the per-IP registration limiter (max 10 per hour).
test('registration enforces an 8-character password and login returns a working token', async () => {
  await User.deleteMany({});

  const short = await call('POST', '/auth/register', { body: { ...REGISTRATION, password: 'short12' } });
  assert.equal(short.status, 400);
  assert.match(short.data.errors.password, /at least 8/);

  const ok = await call('POST', '/auth/register', { body: { ...REGISTRATION, password: 'LongEnough1' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.user.status, 'pending');
  assert.equal(ok.data.user.passwordHash, undefined);

  const stored = await User.findOne({ email: REGISTRATION.email });
  assert.equal(stored.passwordHash, undefined, 'passwordHash is not selected by default');

  const duplicate = await call('POST', '/auth/register', { body: { ...REGISTRATION, password: 'LongEnough1' } });
  assert.equal(duplicate.status, 409);

  const pending = await call('POST', '/auth/login', { body: { email: REGISTRATION.email, password: 'LongEnough1' } });
  assert.equal(pending.status, 403);

  await User.updateOne({ email: REGISTRATION.email }, { status: 'approved' });
  const wrong = await call('POST', '/auth/login', { body: { email: REGISTRATION.email, password: 'WrongPass1' } });
  assert.equal(wrong.status, 401);

  const login = await call('POST', '/auth/login', { body: { email: REGISTRATION.email, password: 'LongEnough1' } });
  assert.equal(login.status, 200);
  assert.ok(login.data.token);
  assert.equal(login.data.user.passwordHash, undefined);

  const me = await call('GET', '/auth/me', { token: login.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, REGISTRATION.email);
});

test('login is limited after 10 failed attempts for the same IP and email', async () => {
  const email = 'throttle@test.in';
  await makeApprovedUser(email, 'CorrectPass1');

  for (let i = 0; i < 10; i += 1) {
    const attempt = await call('POST', '/auth/login', { body: { email, password: 'WrongPass1' } });
    assert.equal(attempt.status, 401);
  }

  const blocked = await call('POST', '/auth/login', { body: { email, password: 'CorrectPass1' } });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.match(blocked.data.message, /Too many sign-in attempts/);

  // Counter lives in MongoDB, so every API process shares the same window.
  const counter = await RateLimit.findOne({ _id: { $regex: `^login:.*throttle@test\\.in$` } }).lean();
  assert.equal(counter.count, 11);
  assert.ok(counter.resetAt > new Date());

  // A different account from the same address still has its own budget.
  const otherEmail = 'other@test.in';
  await makeApprovedUser(otherEmail, 'CorrectPass1');
  const other = await call('POST', '/auth/login', { body: { email: otherEmail, password: 'CorrectPass1' } });
  assert.equal(other.status, 200);
});

// 3 register requests were already spent in the first test; 7 more reach the limit of 10.
test('registration is limited after 10 requests from one IP', async () => {
  for (let i = 0; i < 7; i += 1) {
    const attempt = await call('POST', '/auth/register', { body: {} });
    assert.equal(attempt.status, 400);
  }
  const blocked = await call('POST', '/auth/register', { body: { ...REGISTRATION, email: 'late@test.in', password: 'LongEnough1' } });
  assert.equal(blocked.status, 429);
  assert.match(blocked.data.message, /Too many registration attempts/);

  const counter = await RateLimit.findOne({ _id: { $regex: '^register:' } }).lean();
  assert.equal(counter.count, 11);
});
