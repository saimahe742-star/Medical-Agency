import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Medicine from '../src/models/Medicine.js';
import ServiceArea from '../src/models/ServiceArea.js';
import User from '../src/models/User.js';
import { seedCatalogData } from '../src/seed.js';

before(async () => {
  delete process.env.MONGODB_URI;
  // seed.js loads dotenv/config — never let a local .env point tests at the
  // persistent demo folder; every test run must start from a clean temp database.
  delete process.env.DEMO_DB_PATH;
  process.env.JWT_SECRET = 'test-secret';
  await connectDB();
});

after(async () => {
  await disconnectDB();
});

test('catalogue seed inserts medicines and areas exactly once and never creates users', async () => {
  await Medicine.deleteMany({});
  await ServiceArea.deleteMany({});
  await User.deleteMany({});

  const first = await seedCatalogData();
  assert.equal(first.medicines, 20);
  assert.equal(first.areas, 4);

  // Running again must be a no-op — no duplicates on a live database.
  const second = await seedCatalogData();
  assert.equal(second.medicines, 0);
  assert.equal(second.areas, 0);

  assert.equal(await Medicine.countDocuments({}), 20);
  assert.equal(await ServiceArea.countDocuments({}), 4);
  assert.equal(await User.countDocuments({}), 0, 'the catalogue seed must never create accounts');
});

test('catalogue seed keeps records that already exist (e.g. hand-made service areas)', async () => {
  await ServiceArea.deleteMany({});
  await ServiceArea.create({
    name: 'Erode',
    code: 'ERO',
    note: 'Hand-made area',
    active: true,
    sortOrder: 1,
    pincodes: [{ code: '638001', active: true }],
  });

  const result = await seedCatalogData();
  assert.equal(result.areas, 3, 'the existing Erode area is kept, the other three are added');
  assert.equal(await ServiceArea.countDocuments({ name: 'Erode' }), 1, 'no duplicate Erode area');
  assert.equal(await ServiceArea.countDocuments({}), 4);
  assert.equal(await Medicine.countDocuments({}), 20, 'medicines were already seeded in the first test');
});
