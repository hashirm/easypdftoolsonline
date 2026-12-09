const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 250,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP address. Please wait a few minutes and try again.',
  },
});

const pdfProcessingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'PDF processing rate limit reached. Please try again shortly.',
  },
});

module.exports = {
  apiLimiter,
  pdfProcessingLimiter,
};
