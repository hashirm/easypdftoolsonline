const multer = require('multer');
const { cleanupUploadedFiles } = require('../utils/fileCleanup');

/**
 * Strips any accidental server filesystem paths from outgoing error messages
 * so internal directories are never exposed to clients.
 */
function sanitizeErrorMessage(rawMessage = 'An unexpected error occurred.') {
  return String(rawMessage)
    .replace(/(\/[a-zA-Z0-9._-]+){2,}/g, '[redacted-path]')
    .replace(/[A-Za-z]:\\(?:[^\\/:*?"<>|\r\n]+\\)+[^\\/:*?"<>|\r\n]*/g, '[redacted-path]');
}

function notFoundHandler(_req, res) {
  res.status(404).json({
    success: false,
    error: 'Requested API endpoint does not exist.',
  });
}

async function globalErrorHandler(err, req, res, _next) {
  // Always delete temporary uploaded files when an error occurs mid-request
  await cleanupUploadedFiles(req);

  if (err instanceof multer.MulterError) {
    let friendly = 'File upload error.';
    if (err.code === 'LIMIT_FILE_SIZE') {
      friendly = `Uploaded file exceeds the ${process.env.MAX_FILE_SIZE_MB || 50} MB maximum size limit.`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      friendly = `Too many files uploaded at once (maximum ${process.env.MAX_FILES_PER_REQUEST || 20}).`;
    }
    return res.status(400).json({
      success: false,
      error: friendly,
    });
  }

  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  const safeMessage =
    statusCode === 500
      ? 'Internal server error while processing your request.'
      : sanitizeErrorMessage(err.message);

  if (statusCode === 500 && process.env.NODE_ENV !== 'test') {
    console.error('[ServerError]', err);
  }

  return res.status(statusCode).json({
    success: false,
    error: safeMessage,
  });
}

module.exports = {
  notFoundHandler,
  globalErrorHandler,
  sanitizeErrorMessage,
};
