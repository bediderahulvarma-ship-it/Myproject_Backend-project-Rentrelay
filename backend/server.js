const app = require('./app');
const { PORT, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { ensureUploadDirectories } = require('./services/uploadService');

let server = null;

async function startServer() {
  try {
    validateEnv({ requireDb: true });
    await ensureUploadDirectories();
    await connectDB();

    server = app.listen(PORT, () => {
      console.log(`[Server] RentRelay backend running on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      console.error('[Server] Startup error:', err.message);
      process.exit(1);
    });
  } catch (err) {
    console.error('[Startup] Failed to initialize RentRelay backend:', err.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[Shutdown] Received ${signal}. Closing server gracefully...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[Shutdown] Error during shutdown:', err.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
