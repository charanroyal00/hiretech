import dns from 'node:dns';
import mongoose from 'mongoose';
import env from './env.js';

const READY_STATE_MAP = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Workaround for Node.js on Windows defaulting c-ares DNS to 127.0.0.1,
 * which causes mongodb+srv:// SRV lookups to fail with ECONNREFUSED.
 */
export function configureSrvDnsFallback(mongoUri) {
  if (!mongoUri?.startsWith('mongodb+srv://')) return;

  const currentServers = dns.getServers();
  if (
    currentServers.length === 0 ||
    currentServers.every((server) => server === '127.0.0.1' || server === '::1')
  ) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

/**
 * Establishes a MongoDB connection via Mongoose when MONGO_URI is provided.
 * If MONGO_URI is missing, logs setup guidance without crashing the server so
 * the health-check endpoint can still report database readiness accurately.
 */
export async function connectDB() {
  if (!env.mongoUri) {
    console.warn(
      '[Database] MONGO_URI is not set in server/.env. Running without an active MongoDB connection.'
    );
    return { connected: false, reason: 'MONGO_URI not configured' };
  }

  try {
    configureSrvDnsFallback(env.mongoUri);
    const conn = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[Database] MongoDB connected: ${conn.connection.host}`);
    return { connected: true, host: conn.connection.host };
  } catch (error) {
    console.error(`[Database] Connection failed: ${error.message}`);
    return { connected: false, reason: error.message };
  }
}

/**
 * Returns a sanitized snapshot of the current Mongoose connection state.
 */
export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;

  return {
    configured: Boolean(env.mongoUri),
    state: READY_STATE_MAP[readyState] || 'unknown',
    readyState,
    host: readyState === 1 ? mongoose.connection.host : null,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}

