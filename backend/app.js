const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');

const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, globalErrorHandler } = require('./middleware/errorMiddleware');
const { getDatabaseStatus } = require('./utils/db');
const { countActiveTempFiles } = require('./utils/fileCleanup');
const { checkBinaryInstalled } = require('./services/pdfBackendService');
const { isR2Configured } = require('./services/r2StorageService');

const pdfRoutes = require('./routes/pdfRoutes');
const telemetryRoutes = require('./routes/telemetryRoutes');
const contactRoutes = require('./routes/contactRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();

// Trust single reverse proxy hop (Nginx / Cloudflare on VPS)
app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Secure CORS allowlist
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser health checks / curl (no Origin header) and whitelisted frontend URLs
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS policy.');
      err.statusCode = 403;
      return callback(err);
    },
    exposedHeaders: [
      'Content-Disposition',
      'X-Original-Size',
      'X-Compressed-Size',
      'X-Did-Compress',
      'X-Compression-Engine',
      'X-Conversion-Engine',
    ],
  })
);

app.use(compression());
app.use('/api/ai', apiLimiter, aiRoutes);
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: false, limit: '512kb' }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('short'));
}

app.use('/api', apiLimiter);

// Health-check endpoint (never exposes filesystem paths or credentials)
app.get('/api/health', async (_req, res) => {
  const [hasGhostscript, hasLibreOffice, activeTempFiles] = await Promise.all([
    checkBinaryInstalled('gs'),
    checkBinaryInstalled('soffice'),
    countActiveTempFiles(),
  ]);

  res.status(200).json({
    success: true,
    service: 'easypdftoolsonline-api',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.round(process.uptime()),
    database: getDatabaseStatus(),
    storage: {
      r2Enabled: isR2Configured(),
      activeTempFiles,
    },
    capabilities: {
      pdfLib: true,
      sharp: true,
      aesEncryption: true,
      ooxmlEngine: true,
      ghostscript: hasGhostscript,
      libreOffice: hasLibreOffice,
    },
  });
});

app.use('/api/pdf', pdfRoutes);
app.use('/api/telemetry', telemetryRoutes);
app.use('/api/contact', contactRoutes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

module.exports = app;
