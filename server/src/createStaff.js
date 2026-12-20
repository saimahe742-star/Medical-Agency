import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { bootstrapStaff } from './seed.js';

/*
 * Creates the first staff (wholesale desk) account in the database configured by MONGODB_URI.
 * Reads STAFF_EMAIL, STAFF_PASSWORD, STAFF_NAME (optional) and STAFF_PHONE (optional) from server/.env.
 * Run with: npm run create-staff
 */
async function run() {
  if (!process.env.MONGODB_URI) {
    console.error(
      '[create-staff] MONGODB_URI is not set. Add your MongoDB connection string to server/.env first.'
    );
    process.exit(1);
  }
  let connected = false;
  try {
    await connectDB();
    connected = true;
    const created = await bootstrapStaff();
    if (!created) {
      console.log('[create-staff] Nothing was created. Either a staff account already exists, or STAFF_EMAIL / STAFF_PASSWORD is missing in server/.env.');
    }
  } catch (err) {
    console.error('[create-staff] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (connected) await disconnectDB();
  }
}

run();
