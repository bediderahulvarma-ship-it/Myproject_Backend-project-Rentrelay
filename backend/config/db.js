const dns = require('dns');
const mongoose = require('mongoose');

let listenersAttached = false;

/**
 * Connect to MongoDB Atlas using MONGODB_URI.
 * Configures connection lifecycle listeners for errors and disconnection.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  if (!listenersAttached) {
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected from database.');
    });

    listenersAttached = true;
  }

  const connectOptions = {
    dbName: 'rentrelay',
    serverSelectionTimeoutMS: 10000,
  };

  try {
    const conn = await mongoose.connect(uri, connectOptions);
    console.log(
      `[MongoDB] Connected to host '${conn.connection.host}', database '${conn.connection.name}'`
    );
    return conn;
  } catch (err) {
    // On some Windows networks, Node's c-ares resolver gets ECONNREFUSED for SRV lookups.
    // Fallback to public DNS resolvers and retry once before failing.
    if (uri.startsWith('mongodb+srv://') && err.message?.includes('querySrv ECONNREFUSED')) {
      console.warn('[MongoDB] SRV lookup refused by default DNS; retrying with public DNS fallback...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      const conn = await mongoose.connect(uri, connectOptions);
      console.log(
        `[MongoDB] Connected to host '${conn.connection.host}', database '${conn.connection.name}'`
      );
      return conn;
    }

    console.error('[MongoDB] Failed to connect:', err.message);
    throw err;
  }
}

/**
 * Gracefully close the Mongoose connection.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('[MongoDB] Connection closed cleanly.');
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
