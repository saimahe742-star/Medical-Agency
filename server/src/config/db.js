import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB.
 * - If MONGODB_URI is set (e.g. MongoDB Atlas or a local mongod), it is used.
 * - Otherwise a throw-away in-memory MongoDB is started for local development,
 *   so the project runs without any database installation.
 */
export async function connectDB() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('sakthimurugan_wholesale');
    console.log('[db] MONGODB_URI is not set — using an in-memory MongoDB (development mode)');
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
