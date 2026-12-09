const mongoose = require('mongoose');

let dbState = {
  connected: false,
  status: 'unconfigured',
  lastError: null,
};

function isPlaceholderUri(uri) {
  if (!uri || typeof uri !== 'string') return true;
  const trimmed = uri.trim();
  if (!trimmed) return true;
  if (trimmed === 'YOUR_MONGODB_ATLAS_CONNECTION_STRING') return true;
  if (!trimmed.startsWith('mongodb://') && !trimmed.startsWith('mongodb+srv://')) {
    return true;
  }
  return false;
}

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (isPlaceholderUri(uri)) {
    dbState = {
      connected: false,
      status: 'unconfigured',
      lastError:
        'MONGODB_URI is not configured yet (placeholder detected). Running in stateless mode.',
    };
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        '[Database] MONGODB_URI is set to placeholder or empty. Running in stateless mode until MongoDB Atlas URI is provided in backend/.env.'
      );
    }
    return dbState;
  }

  mongoose.connection.on('connected', () => {
    dbState = { connected: true, status: 'connected', lastError: null };
  });

  mongoose.connection.on('disconnected', () => {
    dbState = { ...dbState, connected: false, status: 'disconnected' };
  });

  mongoose.connection.on('error', (err) => {
    dbState = {
      connected: false,
      status: 'error',
      lastError: 'Database connection error occurred.',
    };
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Database] MongoDB connection error:', err.message);
    }
  });

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
      maxPoolSize: 10,
    });
    dbState = { connected: true, status: 'connected', lastError: null };
    if (process.env.NODE_ENV !== 'test') {
      console.log('[Database] Connected to MongoDB Atlas successfully.');
    }
  } catch (err) {
    dbState = {
      connected: false,
      status: 'connection_failed',
      lastError: 'Unable to reach MongoDB Atlas. Check network whitelist and credentials.',
    };
    if (process.env.NODE_ENV !== 'test') {
      console.error(
        '[Database] Failed to connect to MongoDB Atlas on startup:',
        err.message
      );
    }
  }

  return dbState;
}

function getDatabaseStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    status: mongoose.connection.readyState === 1 ? 'connected' : dbState.status,
  };
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  getDatabaseStatus,
  disconnectDatabase,
  isPlaceholderUri,
};
