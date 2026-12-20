import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { signToken } from '../src/middleware/auth.js';
import User from '../src/models/User.js';
import Medicine from '../src/models/Medicine.js';
import ServiceArea from '../src/models/ServiceArea.js';
import Order from '../src/models/Order.js';
import orderRoutes from '../src/routes/order.routes.js';
import adminRoutes from '../src/routes/admin.routes.js';

let server;
let base;
let medicine;
let medicineId;
let adminToken;
let clientToken;

async function makeUser(role, email) {
  const user = new User({ role, name: 'Test User', email, status: 'approved' });
  await user.setPassword('Test@123');
  return user.save();
}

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

async function placeOrder(quantity) {
  return call('POST', '/orders', {
    token: clientToken,
    body: {
      items: [{ medicineId, quantity }],
      delivery: { pincode: '638001', address: '12 Test Street, Erode', contactName: 'Test User', phone: '9876543210' },
    },
  });
}

const stockNow = async () => (await Medicine.findById(medicineId)).stock;

test('public tracking stops answering after 100 lookups from one IP', async () => {
  for (let i = 0; i < 100; i += 1) {
    const res = await call('GET', '/orders/track/SMA-20260101-AAAAAAAAAA');
    assert.equal(res.status, 404);
  }
  const blocked = await call('GET', '/orders/track/SMA-20260101-AAAAAAAAAA');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
});

before(async () => {
  delete process.env.MONGODB_URI;
  process.env.JWT_SECRET = 'test-secret';
  await connectDB();

  const app = express();
  app.use(express.json());
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);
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

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Medicine.deleteMany({}), ServiceArea.deleteMany({}), Order.deleteMany({})]);
  await ServiceArea.create({
    name: 'Erode',
    code: 'ERO',
    active: true,
    pincodes: [{ code: '638001', active: true }],
  });
  medicine = await Medicine.create({
    brandName: 'Test Med',
    salt: 'Test salt',
    manufacturer: 'Test Labs',
    category: 'Test',
    dosageForm: 'Tablet',
    packSize: '10 Tablets',
    wholesaleRate: 100,
    mrp: 120,
    stock: 10,
  });
  medicineId = medicine.id;
  adminToken = signToken(await makeUser('admin', 'admin@test.in'));
  clientToken = signToken(await makeUser('client', 'client@test.in'));
});

test('totals include 12% GST, stock is deducted on confirm and restored on cancel', async () => {
  const placed = await placeOrder(3);
  assert.equal(placed.status, 201);
  const order = placed.data.order;
  assert.match(order.reference, /^SMA-\d{8}-[A-Z2-9]{10}$/);
  assert.equal(order.subtotal, 300);
  assert.equal(order.gstAmount, 36);
  assert.equal(order.total, 336);
  assert.equal(await stockNow(), 10, 'placing an order must not touch stock');

  const confirmed = await call('PATCH', `/admin/orders/${order.id}/status`, {
    token: adminToken,
    body: { status: 'Confirmed' },
  });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.data.order.status, 'Confirmed');
  assert.equal(confirmed.data.order.stockDeducted, true);
  assert.equal(await stockNow(), 7);

  const cancelled = await call('PATCH', `/admin/orders/${order.id}/status`, {
    token: adminToken,
    body: { status: 'Cancelled' },
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.order.status, 'Cancelled');
  assert.equal(cancelled.data.order.stockDeducted, false);
  assert.equal(await stockNow(), 10);
});

test('two simultaneous confirmations deduct stock once', async () => {
  const order = (await placeOrder(4)).data.order;
  const patch = () =>
    call('PATCH', `/admin/orders/${order.id}/status`, { token: adminToken, body: { status: 'Confirmed' } });

  const results = await Promise.all([patch(), patch()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await stockNow(), 6);

  const saved = await Order.findById(order.id);
  assert.equal(saved.statusHistory.filter((entry) => entry.status === 'Confirmed').length, 1);
});

test('confirming without enough stock is refused and changes nothing', async () => {
  const order = (await placeOrder(8)).data.order;
  await Medicine.updateOne({ _id: medicineId }, { $set: { stock: 5 } });

  const confirmed = await call('PATCH', `/admin/orders/${order.id}/status`, {
    token: adminToken,
    body: { status: 'Confirmed' },
  });
  assert.equal(confirmed.status, 400);
  assert.match(confirmed.data.message, /only 5 pack/);
  assert.equal(await stockNow(), 5);

  const saved = await Order.findById(order.id);
  assert.equal(saved.status, 'Pending');
  assert.equal(saved.stockDeducted, false);
  assert.equal(saved.statusHistory.length, 1);
});

test('a desk confirmation and a client cancel at the same time leave a consistent order', async () => {
  const order = (await placeOrder(4)).data.order;
  const results = await Promise.all([
    call('PATCH', `/admin/orders/${order.id}/status`, { token: adminToken, body: { status: 'Confirmed' } }),
    call('PATCH', `/orders/${order.id}/cancel`, { token: clientToken, body: {} }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);

  const saved = await Order.findById(order.id);
  if (saved.status === 'Confirmed') {
    assert.equal(saved.stockDeducted, true);
    assert.equal(await stockNow(), 6);
  } else {
    assert.equal(saved.status, 'Cancelled');
    assert.equal(saved.stockDeducted, false);
    assert.equal(await stockNow(), 10);
  }
});
