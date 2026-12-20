import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

/**
 * Connects Mongoose to MongoDB Atlas / local MongoDB, or an ephemeral
 * in-memory MongoDB instance when USE_IN_MEMORY_DB=true.
 */
export async function connectDB() {
  if (env.useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log('Connected to ephemeral in-memory MongoDB for local demo');
    return;
  }

  await mongoose.connect(env.mongodbUri);
  console.log('Connected to MongoDB');
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
