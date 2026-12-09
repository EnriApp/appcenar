import fs from 'node:fs';
import net from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { env } from './env.js';

let connectionPromise = null;
let memoryServerInstance = null;

function isLoopbackUriReachable(uri) {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    return Promise.resolve(true);
  }

  const host = parsed.hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    return Promise.resolve(true);
  }

  const port = Number(parsed.port || 27017);
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 400);

    socket.once('connect', () => {
      clearTimeout(timer);
      socket.end();
      resolve(true);
    });

    socket.once('error', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(false);
    });
  });
}

async function startPersistedMemoryMongo(dataPath, dbName) {
  if (!fs.existsSync(dataPath)) {
    fs.mkdirSync(dataPath, { recursive: true });
  }

  // Remove stale zero-byte lock left by forced container termination if present
  const lockFile = `${dataPath}/mongod.lock`;
  if (fs.existsSync(lockFile)) {
    try {
      if (fs.statSync(lockFile).size === 0) {
        fs.unlinkSync(lockFile);
      }
    } catch {
      // Ignore lock cleanup failure
    }
  }

  memoryServerInstance = await MongoMemoryServer.create({
    instance: {
      dbPath: dataPath,
      storageEngine: 'wiredTiger',
      dbName,
    },
  });

  return memoryServerInstance.getUri(dbName);
}

export async function connectDatabase(options = {}) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    if (!fs.existsSync(env.uploadsDir)) {
      fs.mkdirSync(env.uploadsDir, { recursive: true });
    }

    const customUri = options.mongoUri || env.mongoUri;
    const dataPath = options.mongoDataPath || env.mongoDataPath;
    const dbName = options.mongoDbName || env.mongoDbName;

    let uri = customUri;
    if (uri) {
      const reachable = await isLoopbackUriReachable(uri);
      if (!reachable) {
        uri = '';
      }
    }

    if (!uri) {
      uri = await startPersistedMemoryMongo(dataPath, dbName);
    }

    await mongoose.connect(uri, {
      dbName,
    });

    return mongoose.connection;
  })();

  try {
    return await connectionPromise;
  } catch (error) {
    connectionPromise = null;
    throw error;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
  connectionPromise = null;
}
