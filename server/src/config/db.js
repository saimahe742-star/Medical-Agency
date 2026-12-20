import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

let memoryServer = null;

// Repository root of the API (this file lives in src/config/), so demo paths do
// not depend on the shell's working directory.
const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Connects to MongoDB.
 * - If MONGODB_URI is set (e.g. MongoDB Atlas or a local mongod), it is used.
 * - Otherwise a local MongoDB started by mongodb-memory-server is used, so the
 *   project runs without any database installation.
 *
 *   DEMO_DB_PATH points that local MongoDB at a folder inside the project
 *   (e.g. `.demo-data`), so registered clients, orders and stock changes survive
 *   backend restarts. When it is left empty the data lives in a temporary
 *   directory that is deleted on shutdown — which is what `npm test` relies on
 *   for a clean database on every run.
 */
export async function connectDB() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');

    const configuredPath = String(process.env.DEMO_DB_PATH || '').trim();
    const dbPath = configuredPath
      ? path.isAbsolute(configuredPath)
        ? configuredPath
        : path.resolve(SERVER_ROOT, configuredPath)
      : undefined;

    // wiredTiger writes to disk; the temporary default (ephemeralForTest) never does.
    if (dbPath) await mkdir(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({ instance: dbPath ? { dbPath, storageEngine: 'wiredTiger' } : {} });
    uri = memoryServer.getUri('sakthimurugan_wholesale');
    console.log(
      dbPath
        ? `[db] MONGODB_URI is not set — using the local demo database at ${dbPath} (kept across restarts)`
        : '[db] MONGODB_URI is not set — using a temporary in-memory MongoDB (development mode)'
    );
  }

  await mongoose.connect(uri);
  console.log(`[db] Connected to database "${mongoose.connection.name}"`);
  return uri;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
