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
    console.log('[db] MONGODB_URI is not set — using an in-memory MongoDB (development mode)');
  }