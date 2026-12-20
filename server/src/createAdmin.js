import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { bootstrapAdmin } from './seed.js';

/*
 * Creates the first administrator account in the database configured by MONGODB_URI.
 * Reads ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME (optional) and ADMIN_PHONE (optional) from server/.env.
 * Run with: npm run create-admin
 */
async function run() {
  if (!process.env.MONGODB_URI) {
    console.error(
      '[create-admin] MONGODB_URI is not set. Add your MongoDB connection string to server/.env first.'
    );
    process.exit(1);
  }
  let connected = false;
  try {
    await connectDB();
    connected = true;
    const created = await bootstrapAdmin();
    if (!created) {
      console.log('[create-admin] Nothing was created. Either an administrator already exists, or ADMIN_EMAIL / ADMIN_PASSWORD is missing in server/.env.');
    }
  } catch (err) {
    console.error('[create-admin] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (connected) await disconnectDB();
  }
}

run();
