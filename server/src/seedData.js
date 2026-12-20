import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { seedCatalogData } from './seed.js';

/*
 * Inserts the medicine catalogue and service areas into the database configured
 * by MONGODB_URI, skipping records that already exist. Never creates users or
 * orders, so it is safe to run against a live database that already holds data.
 * Run with: npm run seed-data
 */
async function run() {
  if (!process.env.MONGODB_URI) {
    console.error(
      '[seed-data] MONGODB_URI is not set. Add your MongoDB connection string to server/.env first.'
    );
    process.exit(1);
  }
  let connected = false;
  try {
    await connectDB();
    connected = true;
    const result = await seedCatalogData();
    console.log(
      `[seed-data] Added ${result.medicines} medicine(s) and ${result.areas} service area(s); existing records were kept.`
    );
    if (result.medicines === 0 && result.areas === 0) {
      console.log('[seed-data] Nothing to add — the catalogue is already complete.');
    }
  } catch (err) {
    console.error('[seed-data] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (connected) await disconnectDB();
  }
}

run();
