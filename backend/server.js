require('dotenv').config();
const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./utils/db');
const {
  ensureDirectories,
  purgeExpiredTempFiles,
  startTempCleanupScheduler,
} = require('./utils/fileCleanup');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await ensureDirectories();
  await purgeExpiredTempFiles(Number(process.env.FILE_RETENTION_MINUTES) || 15);
  await connectDatabase();
  const cleanupTimer = startTempCleanupScheduler();

  const server = app.listen(PORT, () => {
    console.log(
      `[Server] Easy PDF Tools Online API listening on http://localhost:${PORT} (${
        process.env.NODE_ENV || 'development'
      })`
    );
  });

  const gracefulShutdown = async (signal) => {
    console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
    clearInterval(cleanupTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup failure:', err);
  process.exit(1);
});
