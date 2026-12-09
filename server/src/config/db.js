import mongoose from 'mongoose';

let memoryServer = null;
let dbMode = 'mongodb';
let connectPromise = null;

export const getDbMode = () => dbMode;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return { mode: dbMode, uri: process.env.MONGODB_URI || 'connected' };
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/taskflow';
    const isServerless = Boolean(process.env.VERCEL);
    const hasCustomUri = Boolean(process.env.MONGODB_URI);
    const allowFallback =
      !isServerless &&
      process.env.NODE_ENV !== 'production' &&
      process.env.USE_MEMORY_FALLBACK !== 'false';

    if ((isServerless || process.env.NODE_ENV === 'production') && !hasCustomUri) {
      connectPromise = null;
      throw new Error(
        'MONGODB_URI environment variable is required in production. Add your MongoDB Atlas URI in Project Settings -> Environment Variables.'
      );
    }

    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: isServerless ? 10 : 50,
        minPoolSize: isServerless ? 1 : 5,
      });
      dbMode = uri.includes('mongodb+srv') ? 'mongodb-atlas' : 'mongodb-local';
      console.log(`[DB] Connected to MongoDB (${dbMode})`);
      return { mode: dbMode, uri };
    } catch (err) {
      if (!allowFallback) {
        connectPromise = null;
        console.error('[DB] Failed to connect to MongoDB:', err.message);
        throw err;
      }

      console.warn(`[DB] Local MongoDB unavailable (${err.message}). Starting embedded MongoDB Memory Server...`);
      try {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create({
          instance: {
            dbName: 'taskflow',
          },
        });
      } catch (memErr) {
        connectPromise = null;
        throw new Error(
          `MongoDB unavailable (${err.message}) and embedded fallback could not load (${memErr.message}). Set MONGODB_URI and allow 0.0.0.0/0 in Atlas Network Access.`
        );
      }
      const memUri = memoryServer.getUri();
      await mongoose.connect(memUri);
      dbMode = 'mongodb-memory-server';
      console.log(`[DB] Connected to embedded MongoDB instance (${memUri})`);
      return { mode: dbMode, uri: memUri };
    }
  })();

  return connectPromise;
}

export async function disconnectDatabase() {
  connectPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
  }
}
