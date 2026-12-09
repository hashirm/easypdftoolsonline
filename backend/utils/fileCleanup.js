const fs = require('fs/promises');
const path = require('path');

const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');
const TEMP_DIR = path.resolve(__dirname, '..', 'temp');

async function ensureDirectories() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(TEMP_DIR, { recursive: true });
}

async function safeDeleteFile(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Already removed or inaccessible
  }
}

async function cleanupUploadedFiles(req) {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  await Promise.all(files.map((f) => safeDeleteFile(f.path)));
}

async function purgeExpiredTempFiles(retentionMinutes = 15) {
  const cutoffMs = Date.now() - retentionMinutes * 60 * 1000;
  let removedCount = 0;

  for (const dir of [UPLOADS_DIR, TEMP_DIR]) {
    try {
      const entries = await fs.readdir(dir);
      for (const name of entries) {
        if (name === '.gitkeep') continue;
        const fullPath = path.join(dir, name);
        try {
          const stat = await fs.stat(fullPath);
          if (stat.isFile() && stat.mtimeMs < cutoffMs) {
            await fs.unlink(fullPath);
            removedCount += 1;
          }
        } catch {
          // Ignore race condition if file was already unlinked
        }
      }
    } catch {
      // Directory may not exist yet
    }
  }

  return removedCount;
}

async function countActiveTempFiles() {
  let count = 0;
  for (const dir of [UPLOADS_DIR, TEMP_DIR]) {
    try {
      const entries = await fs.readdir(dir);
      count += entries.filter((name) => name !== '.gitkeep').length;
    } catch {
      // Ignore
    }
  }
  return count;
}

function startTempCleanupScheduler() {
  const retentionMinutes = Math.max(1, Number(process.env.FILE_RETENTION_MINUTES) || 15);
  const intervalMs = 5 * 60 * 1000; // Sweep every 5 minutes

  const timer = setInterval(() => {
    purgeExpiredTempFiles(retentionMinutes).catch(() => {});
  }, intervalMs);

  // Allow Node process to exit cleanly during tests/shutdown
  if (timer.unref) timer.unref();
  return timer;
}

module.exports = {
  UPLOADS_DIR,
  TEMP_DIR,
  ensureDirectories,
  safeDeleteFile,
  cleanupUploadedFiles,
  purgeExpiredTempFiles,
  countActiveTempFiles,
  startTempCleanupScheduler,
};
