const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { UPLOADS_DIR, cleanupUploadedFiles } = require('../utils/fileCleanup');

const MAX_FILE_SIZE_BYTES = (Number(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024;
const MAX_FILES = Number(process.env.MAX_FILES_PER_REQUEST) || 20;

const ALLOWED_EXTENSIONS = {
  pdf: new Set(['.pdf']),
  image: new Set(['.jpg', '.jpeg', '.png', '.webp']),
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    // Randomized UUID filename prevents path traversal, collisions, and script execution
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${uuidv4()}${ext || '.bin'}`);
  },
});

function createMulterUploader(expectedKind = 'pdf') {
  const allowedExtSet = ALLOWED_EXTENSIONS[expectedKind] || ALLOWED_EXTENSIONS.pdf;

  return multer({
    storage,
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: MAX_FILES,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowedExtSet.has(ext)) {
        const err = new Error(
          expectedKind === 'pdf'
            ? 'Invalid file extension. Only .pdf documents are accepted.'
            : 'Invalid image extension. Only .jpg, .jpeg, .png, and .webp images are accepted.'
        );
        err.statusCode = 400;
        return cb(err);
      }
      return cb(null, true);
    },
  });
}

async function inspectMagicSignature(filePath, expectedKind) {
  const fh = await fs.open(filePath, 'r');
  try {
    const stat = await fh.stat();
    if (stat.size === 0) {
      return { valid: false, reason: 'Uploaded file is empty (0 bytes).' };
    }

    const buf = Buffer.alloc(32);
    const { bytesRead } = await fh.read(buf, 0, 32, 0);
    const slice = buf.subarray(0, bytesRead);

    if (expectedKind === 'pdf') {
      const ascii = slice.toString('latin1');
      if (!ascii.includes('%PDF-')) {
        return {
          valid: false,
          reason: 'File content does not match a valid PDF header signature.',
        };
      }
      return { valid: true };
    }

    if (expectedKind === 'image') {
      const isJpeg =
        slice.length >= 3 && slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff;
      const isPng =
        slice.length >= 8 &&
        slice[0] === 0x89 &&
        slice[1] === 0x50 &&
        slice[2] === 0x4e &&
        slice[3] === 0x47;
      const isWebp =
        slice.length >= 12 &&
        slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
        slice.subarray(8, 12).toString('ascii') === 'WEBP';

      if (!isJpeg && !isPng && !isWebp) {
        return {
          valid: false,
          reason: 'File content does not match a genuine JPEG, PNG, or WebP image signature.',
        };
      }
      return { valid: true };
    }

    return { valid: true };
  } finally {
    await fh.close();
  }
}

/**
 * Post-upload middleware that inspects binary magic bytes of every uploaded file
 * and immediately deletes non-matching files from disk.
 */
function verifyUploadedFileSignatures(expectedKind = 'pdf') {
  return async (req, _res, next) => {
    const files = [];
    if (req.file) files.push(req.file);
    if (Array.isArray(req.files)) files.push(...req.files);

    if (files.length === 0) {
      const err = new Error('No file was uploaded.');
      err.statusCode = 400;
      return next(err);
    }

    try {
      for (const f of files) {
        const check = await inspectMagicSignature(f.path, expectedKind);
        if (!check.valid) {
          await cleanupUploadedFiles(req);
          const err = new Error(`Rejected "${f.originalname}": ${check.reason}`);
          err.statusCode = 400;
          return next(err);
        }
      }
      return next();
    } catch (err) {
      await cleanupUploadedFiles(req);
      return next(err);
    }
  };
}

module.exports = {
  createMulterUploader,
  verifyUploadedFileSignatures,
};
